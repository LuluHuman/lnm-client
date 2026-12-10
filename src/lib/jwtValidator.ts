import crypto from "node:crypto";

function decryptSecret(secret: string, key?: string) {
    const raw = Buffer.from(secret, "base64");
    const nonce = raw.subarray(0, 12);
    const tag = raw.subarray(raw.length - 16);
    const ciphertext = raw.subarray(12, raw.length - 16);


    const keyMaterial = key || "just for obfuscation";
    const aesKey = crypto.createHash("sha256").update(keyMaterial).digest()

    const decipher = crypto.createDecipheriv("aes-256-gcm", aesKey, nonce);
    decipher.setAuthTag(tag);


    return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString("utf8");
}


function base64urlDecode(str: string): Buffer {
    str = str.replace(/-/g, "+").replace(/_/g, "/");
    while (str.length % 4) str += "=";
    return Buffer.from(str, "base64");
}

export function verifyJwt(token: string): boolean | null {
    const encryptedSecret = process.env.ND_JWT_SECRET
    const key = process.env.PWD_ENCR_KEY

    if (!encryptedSecret) return null

    // A misconfigured ND_JWT_SECRET / PWD_ENCR_KEY makes GCM decryption throw.
    // Treat that as "can't verify" (null) rather than "invalid", so users aren't all logged out.
    let secret: string
    try {
        secret = decryptSecret(encryptedSecret, key)
    } catch (err) {
        console.error("jwtValidator: could not decrypt ND_JWT_SECRET, falling back to unverified mode.", err)
        return null
    }

    const [headerB64, payloadB64, sigB64] = token.split(".");
    if (!headerB64 || !payloadB64 || !sigB64) return false;

    const signingInput = `${headerB64}.${payloadB64}`;
    const expectedSig = crypto
        .createHmac("sha256", secret)
        .update(signingInput)
        .digest();
    const actualSig = base64urlDecode(sigB64);

    if (
        expectedSig.length !== actualSig.length ||
        !crypto.timingSafeEqual(expectedSig, actualSig)
    ) {
        return false
    }

    return true
}
