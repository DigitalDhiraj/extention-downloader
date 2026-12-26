import { createHash, createVerify } from "node:crypto";
import { STORE_INFO, storeName, type Store } from "@/lib/stores";
import { StoreProblem } from "@/server/problem";

export type Integrity = {
  status: "verified" | "failed" | "unknown";
  title: string;
  detail: string;
};

type Bytes = Uint8Array<ArrayBuffer>;
type Field = { number: number; bytes: Bytes };

/** SHA-256 of the public key each store signs every package with. */
const STORE_KEYS: Partial<Record<Store, string>> = {
  chrome: "61f7f2a6bfcf74cd0bc1fe2497cc9b04254c658f79f2145392867ea8366367cf",
  edge: "675bd8eddd385020177ccfeda25103895799fe41eca5c94e61dc13df359da1dc",
};

const HEADER_START = 12;
const RSA_PROOF = 2;
const ECDSA_PROOF = 3;
const SIGNED_DATA = 10000;

/**
 * A CRX3 file is "Cr24", a version, a header length, a protobuf header with signatures, then a ZIP.
 * Reads the header, checks the signatures and returns where the ZIP starts.
 */
export function openCrx(
  file: Bytes,
  store: Store,
  extensionId: string,
): { zipOffset: number; integrity: Integrity } {
  if (file.byteLength < HEADER_START || new TextDecoder().decode(file.subarray(0, 4)) !== "Cr24") {
    throw new StoreProblem("bad-package");
  }
  const view = new DataView(file.buffer, file.byteOffset, file.byteLength);
  const crxVersion = view.getUint32(4, true);
  const headerLength = view.getUint32(8, true);
  const zipOffset = HEADER_START + headerLength;
  if (crxVersion !== 3 || zipOffset >= file.byteLength) throw new StoreProblem("bad-package");

  return { zipOffset, integrity: checkSignatures(file, zipOffset, store, extensionId) };
}

function checkSignatures(file: Bytes, zipOffset: number, store: Store, extensionId: string): Integrity {
  let fields: Field[];
  let signedData: Bytes | undefined;
  let signedId: Bytes | undefined;
  try {
    fields = readFields(file.subarray(HEADER_START, zipOffset));
    signedData = fields.find((field) => field.number === SIGNED_DATA)?.bytes;
    signedId = signedData && readFields(signedData).find((field) => field.number === 1)?.bytes;
  } catch {
    return failed("The signature block is damaged.");
  }
  if (!signedData || !signedId) return failed("The file has no signature.");
  if (toExtensionId(signedId) !== extensionId) return failed("The file is signed for a different extension.");

  const length = new Uint8Array(4);
  new DataView(length.buffer).setUint32(0, signedData.byteLength, true);

  let ownKey = false;
  let storeKey = false;
  for (const field of fields) {
    if (field.number !== RSA_PROOF && field.number !== ECDSA_PROOF) continue;
    const proof = readFields(field.bytes);
    const publicKey = proof.find((part) => part.number === 1)?.bytes;
    const signature = proof.find((part) => part.number === 2)?.bytes;
    if (!publicKey || !signature) continue;

    const digest = createHash("sha256").update(publicKey).digest();
    const isOwnKey = toExtensionId(digest) === extensionId;
    const isStoreKey = digest.toString("hex") === STORE_KEYS[store];
    if (!isOwnKey && !isStoreKey) continue;

    const verifier = createVerify("sha256")
      .update("CRX3 SignedData\0")
      .update(length)
      .update(signedData)
      .update(file.subarray(zipOffset));
    const key = { key: Buffer.from(publicKey), format: "der", type: "spki" } as const;
    if (!verifier.verify(key, signature)) return failed("The contents don't match the signature.");
    ownKey ||= isOwnKey;
    storeKey ||= isStoreKey;
  }

  if (!ownKey) return failed("The file isn't signed with this extension's own key.");
  return {
    status: "verified",
    title: "Signature is valid",
    detail: storeKey
      ? `Signed with this extension's own key and by ${storeName(store)}.`
      : `Signed with this extension's own key. ${STORE_INFO[store].owner}'s signature wasn't found.`,
  };
}

function failed(detail: string): Integrity {
  return { status: "failed", title: "Signature check failed", detail };
}

/** Extension IDs are the first 16 bytes of the key's hash, written with a–p instead of 0–f. */
function toExtensionId(hash: Uint8Array): string {
  return Array.from(hash.subarray(0, 16), (byte) =>
    String.fromCharCode(97 + (byte >> 4), 97 + (byte & 15)),
  ).join("");
}

/** Just enough protobuf to read length-delimited fields and skip the rest. */
function readFields(bytes: Bytes): Field[] {
  const fields: Field[] = [];
  let position = 0;

  const readVarint = () => {
    let result = 0;
    let scale = 1;
    while (true) {
      if (position >= bytes.byteLength) throw new Error("Truncated header");
      const byte = bytes[position++];
      result += (byte & 127) * scale;
      if (byte < 128) return result;
      scale *= 128;
    }
  };

  while (position < bytes.byteLength) {
    const tag = readVarint();
    const wireType = tag & 7;
    if (wireType === 2) {
      const length = readVarint();
      if (position + length > bytes.byteLength) throw new Error("Truncated header");
      fields.push({ number: Math.floor(tag / 8), bytes: bytes.subarray(position, position + length) });
      position += length;
    } else if (wireType === 0) {
      readVarint();
    } else if (wireType === 1) {
      position += 8;
    } else if (wireType === 5) {
      position += 4;
    } else {
      throw new Error("Unknown field type");
    }
  }
  return fields;
}
