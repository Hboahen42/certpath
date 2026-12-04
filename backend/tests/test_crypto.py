import base64

import pytest

from app.core.crypto import KeyCipher, KeyDecryptError, key_hint

OLD_KEY = base64.urlsafe_b64encode(b"old-key-old-key-old-key-old-key!").decode()
NEW_KEY = base64.urlsafe_b64encode(b"new-key-new-key-new-key-new-key!").decode()
API_KEY = "sk-ant-api03-EXAMPLEexampleEXAMPLE-7Q2x"


def test_round_trip_and_the_ciphertext_hides_the_key():
    cipher = KeyCipher([NEW_KEY])
    ciphertext = cipher.encrypt(API_KEY)
    assert API_KEY not in ciphertext
    assert cipher.decrypt(ciphertext) == API_KEY


def test_edge_case_rotation_new_key_first_still_decrypts_old_values():
    old_ciphertext = KeyCipher([OLD_KEY]).encrypt(API_KEY)
    rotated = KeyCipher([NEW_KEY, OLD_KEY])
    assert rotated.decrypt(old_ciphertext) == API_KEY
    # New values are written with the new key only.
    assert KeyCipher([NEW_KEY]).decrypt(rotated.encrypt(API_KEY)) == API_KEY


def test_failure_tampered_or_foreign_ciphertext_does_not_decrypt():
    cipher = KeyCipher([NEW_KEY])
    ciphertext = cipher.encrypt(API_KEY)
    tampered = ciphertext[:-4] + ("AAAA" if not ciphertext.endswith("AAAA") else "BBBB")
    with pytest.raises(KeyDecryptError):
        cipher.decrypt(tampered)
    with pytest.raises(KeyDecryptError):
        KeyCipher([OLD_KEY]).decrypt(ciphertext)
    with pytest.raises(KeyDecryptError):
        cipher.decrypt("not-a-fernet-token")


def test_failure_no_keys_is_rejected():
    with pytest.raises(ValueError):
        KeyCipher([])


def test_hint_is_the_last_four_characters():
    assert key_hint(API_KEY) == "7Q2x"
