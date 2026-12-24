from datetime import datetime, timedelta, timezone
from email import policy
from email.parser import BytesParser
from ipaddress import ip_address
from pathlib import Path
import json
import ssl
import sys
import time

root = Path(__file__).resolve().parents[1] / '.tmp' / 'version-a'
root.mkdir(parents=True, exist_ok=True)
sys.path.insert(0, str(root / 'smtp-deps'))
from aiosmtpd.controller import Controller
from cryptography import x509
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import rsa
from cryptography.x509.oid import NameOID

key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
name = x509.Name([x509.NameAttribute(NameOID.COMMON_NAME, 'Bluebook local SMTP QA')])
now = datetime.now(timezone.utc)
cert = (x509.CertificateBuilder().subject_name(name).issuer_name(name)
        .public_key(key.public_key()).serial_number(x509.random_serial_number())
        .not_valid_before(now - timedelta(minutes=5)).not_valid_after(now + timedelta(hours=12))
        .add_extension(x509.BasicConstraints(ca=True, path_length=0), critical=True)
        .add_extension(x509.SubjectAlternativeName([x509.DNSName('localhost'), x509.IPAddress(ip_address('127.0.0.1'))]), critical=False)
        .sign(key, hashes.SHA256()))
cert_path = root / 'smtp-qa-cert.pem'
key_path = root / 'smtp-qa-key.pem'
cert_path.write_bytes(cert.public_bytes(serialization.Encoding.PEM))
key_path.write_bytes(key.private_bytes(serialization.Encoding.PEM, serialization.PrivateFormat.PKCS8, serialization.NoEncryption()))

class Inbox:
    async def handle_DATA(self, server, session, envelope):
        if not all(address.endswith('@qa.local') for address in envelope.rcpt_tos):
            return '550 QA recipients only'
        message = BytesParser(policy=policy.default).parsebytes(envelope.content)
        (root / 'smtp-qa-message.json').write_text(json.dumps({'recipients': envelope.rcpt_tos, 'body': message.get_body().get_content(), 'tls': bool(session.ssl)}), encoding='utf-8')
        return '250 Accepted into local test inbox'

context = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
context.load_cert_chain(cert_path, key_path)
controller = Controller(Inbox(), hostname='127.0.0.1', port=1587, tls_context=context, require_starttls=True)
controller.start()
print('Local SMTP QA listening on 127.0.0.1:1587 with STARTTLS', flush=True)
try:
    while True:
        time.sleep(1)
finally:
    controller.stop()
