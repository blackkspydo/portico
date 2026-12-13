// Runs in the browser of a device that is being added. It makes the device's key, asks
// for a certificate, and packs both into a file the device can install. The key is made
// here and never sent anywhere.
import forge from "node-forge";
import qrcode from "qrcode-generator";

export interface InstallFile {
  blob: Blob;
  filename: string;
  password: string;
  steps: string[];
}

export interface PendingDevice {
  csr: string;
  matchCode: string;
  finish(certificate: string): Promise<InstallFile>;
}

type Platform = "ios" | "android" | "mac" | "windows" | "linux" | "other";

export function platform(): Platform {
  const nav = typeof navigator === "undefined" ? undefined : navigator;
  const agent = nav?.userAgent ?? "";
  if (/iPhone|iPad|iPod/.test(agent)) return "ios";
  // An iPad asks for desktop sites by calling itself a Mac; a Mac has no touch screen.
  if (/Macintosh/.test(agent) && (nav?.maxTouchPoints ?? 0) > 1) return "ios";
  if (/Android/.test(agent)) return "android";
  if (/Macintosh|Mac OS X/.test(agent)) return "mac";
  if (/Windows/.test(agent)) return "windows";
  if (/Linux|CrOS/.test(agent)) return "linux";
  return "other";
}

function browser(): string {
  const agent = typeof navigator === "undefined" ? "" : navigator.userAgent;
  if (/Firefox\//.test(agent)) return "Firefox";
  if (/Edg\//.test(agent)) return "Edge";
  if (/Chrome\//.test(agent)) return "Chrome";
  if (/Safari\//.test(agent)) return "Safari";
  return "";
}

export function suggestName(): string {
  const agent = typeof navigator === "undefined" ? "" : navigator.userAgent;
  const where = browser();
  const add = (name: string) => (where ? `${name} (${where})` : name);
  switch (platform()) {
    case "ios":
      return /iPad|Macintosh/.test(agent) ? "iPad" : "iPhone";
    case "android":
      return "Android phone";
    case "mac":
      return add("Mac");
    case "windows":
      return add("Windows PC");
    case "linux":
      return add("Linux computer");
    default:
      return "My device";
  }
}

/** Letters and digits that are hard to confuse when read off one screen and typed on another. */
const PASSWORD_ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";

function newPassword(): string {
  const groups: string[] = [];
  for (let group = 0; group < 3; group++) {
    let text = "";
    while (text.length < 4) {
      const byte = crypto.getRandomValues(new Uint8Array(1))[0]!;
      // Reject the top of the range so every symbol is equally likely.
      if (byte < PASSWORD_ALPHABET.length * 8) text += PASSWORD_ALPHABET[byte % PASSWORD_ALPHABET.length];
    }
    groups.push(text);
  }
  return groups.join("-");
}

const toBytes = (binary: string) => Uint8Array.from(binary, (char) => char.charCodeAt(0));
const toBinary = (bytes: Uint8Array) => Array.from(bytes, (byte) => String.fromCharCode(byte)).join("");

async function matchCode(der: Uint8Array): Promise<string> {
  // Must give the same answer as matchCode in worker/src/devices.ts.
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", der as BufferSource));
  const number = (((digest[0]! << 24) | (digest[1]! << 16) | (digest[2]! << 8) | digest[3]!) >>> 0) % 100_000_000;
  const digits = number.toString().padStart(8, "0");
  return `${digits.slice(0, 4)}-${digits.slice(4)}`;
}

/** A name that is safe inside a certificate and a file name. */
function plainName(name: string): string {
  const plain = name
    .normalize("NFKD")
    .replace(/[^\x20-\x7e]/g, "")
    .replace(/[^A-Za-z0-9 ._()-]/g, "")
    .trim()
    .slice(0, 40);
  return plain || "device";
}

const fileStem = (name: string) =>
  "portico-" +
  (plainName(name)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") || "device");

const escapeXml = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function uuid(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6]! & 0x0f) | 0x40;
  bytes[8] = (bytes[8]! & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`.toUpperCase();
}

/**
 * An iPhone installs a certificate from a "configuration profile": this wraps the file in one.
 * The file's password goes in the profile too, so Settings does not ask the person to type one
 * they would have to go back to the browser to read. It was only ever shown on the same page as
 * the download, so the profile is no less private than the two were together.
 */
function appleProfile(p12: Uint8Array, name: string, password: string): string {
  const data = (btoa(toBinary(p12)).match(/.{1,64}/g) ?? []).join("\n\t\t\t\t");
  const label = escapeXml(`Portico (${plainName(name)})`);
  const profileId = uuid();
  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
	<key>PayloadContent</key>
	<array>
		<dict>
			<key>Password</key>
			<string>${escapeXml(password)}</string>
			<key>PayloadCertificateFileName</key>
			<string>${escapeXml(fileStem(name))}.p12</string>
			<key>PayloadContent</key>
			<data>
				${data}
			</data>
			<key>PayloadDescription</key>
			<string>Opens your private Portico services on this device.</string>
			<key>PayloadDisplayName</key>
			<string>${label}</string>
			<key>PayloadIdentifier</key>
			<string>sh.portico.device.${profileId}.certificate</string>
			<key>PayloadType</key>
			<string>com.apple.security.pkcs12</string>
			<key>PayloadUUID</key>
			<string>${uuid()}</string>
			<key>PayloadVersion</key>
			<integer>1</integer>
		</dict>
	</array>
	<key>PayloadDescription</key>
	<string>Opens your private Portico services on this device.</string>
	<key>PayloadDisplayName</key>
	<string>${label}</string>
	<key>PayloadIdentifier</key>
	<string>sh.portico.device.${profileId}</string>
	<key>PayloadType</key>
	<string>Configuration</string>
	<key>PayloadUUID</key>
	<string>${profileId}</string>
	<key>PayloadVersion</key>
	<integer>1</integer>
</dict>
</plist>
`;
}

/** On an iPhone or iPad, only Safari can hand a profile to the Settings app. */
function needsSafari(): boolean {
  const agent = typeof navigator === "undefined" ? "" : navigator.userAgent;
  return platform() === "ios" && /CriOS|FxiOS|EdgiOS|OPiOS|DuckDuckGo|GSA\//.test(agent);
}

function steps(target: Platform | "shared", filename: string): string[] {
  switch (target) {
    case "shared":
      return [
        `Download ${filename} and copy it to each device, for example with AirDrop, a USB stick or your own cloud storage.`,
        "On each device, open the file and enter the password shown above. iPhone and iPad: save it to Files, tap it, then install it under Settings → “Profile Downloaded”.",
        "Open your private services and pick the Portico certificate when asked.",
        "Anyone who gets this file and its password can open your private services. Revoking it here shuts out every device that uses it.",
      ];
    case "ios":
      if (needsSafari()) {
        return [
          "This browser cannot install it. Open this page in Safari and start again there: tap Share, then “Open in Safari”, or copy the address into Safari.",
        ];
      }
      return [
        "Tap Download, then Allow when asked about a configuration profile.",
        "Open the Settings app. Tap “Profile Downloaded” near the top.",
        "Tap Install and enter your device passcode. There is no other password to type.",
        "Open your private services in Safari. Tap Continue when it asks which certificate to use.",
      ];
    case "android":
      return [
        `Tap Download, then open ${filename} from the notification or your Downloads.`,
        "Paste the password when asked. It was copied when you tapped Download, and is shown above.",
        "If asked what it is for, choose “VPN and app user certificate”, and keep the suggested name.",
        "Open your private services in Chrome. Tap Select when it asks which certificate to use.",
      ];
    case "mac":
      return [
        `Download the file, then open ${filename}. Keychain Access opens.`,
        "Choose the “login” keychain if asked, then paste the password. It was copied when you clicked Download, and is shown above.",
        "Open your private services in Safari or Chrome. Pick the Portico certificate when asked, and allow access to the key.",
        "Firefox keeps its own list: Settings → Privacy & Security → View Certificates → Your Certificates → Import.",
      ];
    case "windows":
      return [
        `Download the file, then open ${filename}. The Certificate Import Wizard opens.`,
        "Keep “Current User”, click Next twice, then paste the password. It was copied when you clicked Download, and is shown above.",
        "Keep “Automatically select the certificate store” and finish.",
        "Open your private services in Edge or Chrome and pick the Portico certificate when asked. Firefox: Settings → Privacy & Security → View Certificates → Your Certificates → Import.",
      ];
    default:
      return [
        `Download ${filename}.`,
        "Chrome: Settings → Privacy and security → Security → Manage certificates → Your certificates → Import.",
        "Firefox: Settings → Privacy & Security → View Certificates → Your Certificates → Import.",
        "Paste the password when asked (it was copied when you clicked Download, and is shown above), then open your private services and pick the Portico certificate when asked.",
      ];
  }
}

export async function begin(name: string, options: { shared?: boolean } = {}): Promise<PendingDevice> {
  // RSA, because every phone and computer can import it. Made by the browser itself.
  const pair = await crypto.subtle.generateKey(
    { name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" },
    true,
    ["sign", "verify"],
  );
  const pkcs8 = new Uint8Array(await crypto.subtle.exportKey("pkcs8", pair.privateKey));
  const privateKey = forge.pki.privateKeyFromAsn1(forge.asn1.fromDer(forge.util.createBuffer(toBinary(pkcs8)))) as forge.pki.rsa.PrivateKey;
  const publicKey = forge.pki.setRsaPublicKey(privateKey.n, privateKey.e);

  const request = forge.pki.createCertificationRequest();
  request.publicKey = publicKey;
  request.setSubject([{ name: "commonName", value: plainName(name) }]);
  request.sign(privateKey, forge.md.sha256.create());
  const csr = forge.pki.certificationRequestToPem(request);
  // The code is computed from exactly the bytes the dashboard will decode from the text.
  const der = toBytes(forge.util.decode64(csr.replace(/-----[^-]+-----/g, "").replace(/\s+/g, "")));

  return {
    csr,
    matchCode: await matchCode(der),
    async finish(certificatePem: string): Promise<InstallFile> {
      const certificate = forge.pki.certificateFromPem(certificatePem);
      const certified = certificate.publicKey as forge.pki.rsa.PublicKey;
      if (!certified.n || certified.n.compareTo(privateKey.n) !== 0 || certified.e.compareTo(privateKey.e) !== 0) {
        throw new Error("The certificate is for a different key.");
      }
      const password = newPassword();
      // Triple DES is old, and it is what every system's importer still understands.
      const packed = forge.pkcs12.toPkcs12Asn1(privateKey, [certificate], password, {
        algorithm: "3des",
        // Far more rounds than the library's default, which every importer still accepts.
        count: 50_000,
        friendlyName: `Portico (${plainName(name)})`,
      });
      const p12 = toBytes(forge.asn1.toDer(packed).getBytes());
      const target = platform();
      const stem = fileStem(name);
      if (options.shared) {
        // One file for several kinds of device: the plain format they all read.
        const filename = `${stem}.p12`;
        return { blob: new Blob([p12 as BlobPart], { type: "application/x-pkcs12" }), filename, password, steps: steps("shared", filename) };
      }
      if (target === "ios") {
        const filename = `${stem}.mobileconfig`;
        return {
          blob: new Blob([appleProfile(p12, name, password)], { type: "application/x-apple-aspen-config" }),
          filename,
          // Nothing for the person to type: the profile carries it.
          password: "",
          steps: steps(target, filename),
        };
      }
      const filename = `${stem}.p12`;
      return { blob: new Blob([p12 as BlobPart], { type: "application/x-pkcs12" }), filename, password, steps: steps(target, filename) };
    },
  };
}

export function qrSvg(text: string): string {
  const code = qrcode(0, "M");
  code.addData(text);
  code.make();
  return code.createSvgTag({ cellSize: 4, margin: 4, scalable: true });
}

const api = { platform, suggestName, begin, qrSvg };
if (typeof window !== "undefined") (window as unknown as { PorticoEnrol: typeof api }).PorticoEnrol = api;
