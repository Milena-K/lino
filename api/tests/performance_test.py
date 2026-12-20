import os
import base64
import shutil
import tempfile
import gnupg
import pytest
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from cryptography.hazmat.primitives.kdf.hkdf import HKDF
from cryptography.hazmat.primitives import hashes

SIZES = {"2KB": 2 * 1024, "64KB": 64 * 1024, "1MB": 1024 * 1024}

@pytest.fixture(scope="module")
def gpg_env():
    home = tempfile.mkdtemp()
    os.chmod(home, 0o700)
    gpg = gnupg.GPG(gnupghome=home)

    key_input = gpg.gen_key_input(
        key_type="EDDSA", key_curve="ed25519",
        subkey_type="ECDH", subkey_curve="cv25519",
        name_real="viki", name_email="viki@test.com",
        expire_date=0,
        no_protection=True,
    )
    key = gpg.gen_key(key_input)
    assert key.fingerprint, "key generation failed"

    yield gpg, key.fingerprint
    shutil.rmtree(home, ignore_errors=True)


def test_gpg_decrypt_key(benchmark, gpg_env, aes_key):
    gpg, fp = gpg_env
    payload = base64.b64encode(aes_key).decode()
    encrypted = gpg.encrypt(payload, fp, always_trust=True)
    assert encrypted.ok, encrypted.status
    armored = str(encrypted)

    def dec():
        result = gpg.decrypt(armored)
        assert result.ok
        return result.data
    benchmark(dec)



@pytest.fixture(scope="module")
def aes_key():
    return AESGCM.generate_key(bit_length=256)

@pytest.fixture(scope="module")
def export_key():
    return os.urandom(64)  # stand-in for the OPAQUE export_key


def test_generate_aes_key(benchmark):
    benchmark(AESGCM.generate_key, bit_length=256)


def test_hkdf_derive(benchmark, export_key):
    def derive():
        return HKDF(
            algorithm=hashes.SHA256(), length=32,
            salt=None, info=b"conversation-key",
        ).derive(export_key)
    benchmark(derive)


@pytest.mark.parametrize("size", SIZES.values(), ids=SIZES.keys())
def test_aes_gcm_encrypt(benchmark, aes_key, size):
    aes = AESGCM(aes_key)
    data = os.urandom(size)

    def enc():
        nonce = os.urandom(12)
        return nonce + aes.encrypt(nonce, data, None)
    benchmark(enc)


@pytest.mark.parametrize("size", SIZES.values(), ids=SIZES.keys())
def test_aes_gcm_decrypt(benchmark, aes_key, size):
    aes = AESGCM(aes_key)
    nonce = os.urandom(12)
    ct = aes.encrypt(nonce, os.urandom(size), None)
    benchmark(aes.decrypt, nonce, ct, None)


def test_base64_1mb(benchmark, aes_key):
    aes = AESGCM(aes_key)
    nonce = os.urandom(12)
    ct = aes.encrypt(nonce, os.urandom(SIZES["1MB"]), None)
    benchmark(base64.b64encode, ct)


def test_encrypt_token(benchmark, aes_key):
    aes = AESGCM(aes_key)
    token = b"example-token-" + os.urandom(16)

    def enc():
        nonce = os.urandom(12)
        return nonce + aes.encrypt(nonce, token, None)
    benchmark(enc)
