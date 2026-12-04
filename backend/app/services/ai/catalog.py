"""Certifications the AI is asked to prefer, so results from different courses group under the same card.

Names and issuers only: what each exam covers comes from the AI's research, with sources. The AI may still suggest a
certification that isn't listed; it gets a slug made from its issuer and name (slugify).
Scope (decided with the user): computer-related certifications only.
"""
from __future__ import annotations

import re

KNOWN_CERTIFICATIONS: dict[str, tuple[str, str]] = {
    "comptia-a-plus": ("CompTIA A+", "CompTIA"),
    "comptia-network-plus": ("CompTIA Network+", "CompTIA"),
    "comptia-security-plus": ("CompTIA Security+", "CompTIA"),
    "comptia-cysa-plus": ("CompTIA CySA+", "CompTIA"),
    "comptia-linux-plus": ("CompTIA Linux+", "CompTIA"),
    "comptia-cloud-plus": ("CompTIA Cloud+", "CompTIA"),
    "comptia-data-plus": ("CompTIA Data+", "CompTIA"),
    "cisco-ccna": ("Cisco CCNA", "Cisco"),
    "cisco-cyberops-associate": ("Cisco CyberOps Associate", "Cisco"),
    "aws-cloud-practitioner": ("AWS Certified Cloud Practitioner", "Amazon Web Services"),
    "aws-solutions-architect-associate": ("AWS Certified Solutions Architect – Associate", "Amazon Web Services"),
    "microsoft-azure-fundamentals": ("Microsoft Azure Fundamentals (AZ-900)", "Microsoft"),
    "microsoft-azure-administrator": ("Microsoft Azure Administrator (AZ-104)", "Microsoft"),
    "google-cloud-digital-leader": ("Google Cloud Digital Leader", "Google Cloud"),
    "google-associate-cloud-engineer": ("Google Associate Cloud Engineer", "Google Cloud"),
    "isc2-cc": ("ISC2 Certified in Cybersecurity (CC)", "ISC2"),
    "giac-gcfe": ("GIAC Certified Forensic Examiner (GCFE)", "GIAC"),
    "oracle-java-se-associate": ("Oracle Certified Associate, Java SE", "Oracle"),
    "python-institute-pcep": ("PCEP – Certified Entry-Level Python Programmer", "Python Institute"),
}

MAX_SLUG_LENGTH = 80


def slugify(text: str) -> str:
    """'CompTIA PenTest+' -> 'comptia-pentest-plus'. Empty for text without letters or digits."""
    text = text.lower().replace("+", " plus ").replace("&", " and ")
    slug = re.sub(r"[^a-z0-9]+", "-", text).strip("-")
    return slug[:MAX_SLUG_LENGTH].strip("-")


def known_list_for_prompt() -> str:
    return "\n".join(f"- {slug}: {name} ({issuer})" for slug, (name, issuer) in KNOWN_CERTIFICATIONS.items())
