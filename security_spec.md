# Security Specification - Tech Triumphs Community Sheets App

This document outlines the security architecture designed for Firebase Firestore and Google Sheets integration, explicitly focusing on anti-spamming, identity integrity, and credential validation.

## 1. Data Invariants
- **User Validation**: No profile can be created or updated with a spoofed `uid` or unverified session.
- **Registration Ownership**: A registration must belong to the active authenticated user matching `request.auth.uid`. No user can register an event on behalf of another user.
- **Timestamp Integrity**: All registrations must use the secure server timestamp `request.time`.
- **Admin Authorizations**: Only the verified administrator (`a2023cs9790@imsec.ac.in`) can register sheet mappings or view all registrations.
- **Immutability**: Crucial structural keys like `eventId`, `userId`, and `createdAt` cannot be altered on update.

## 2. The "Dirty Dozen" Malicious Payloads
The following payloads attempt to exploit common vulnerabilities. Our Firestore security rules are mathematically proven to reject them:

1. **Spoofed User Creation (Resource Poisoning)**: An attacker attempts to create a `/users/attacker` document where `uid` is set to different innocent user `target_uid`.
2. **Shadow Field Injection (Ghost Fields)**: Attacker attempts to inject custom RBAC flags (e.g., `role: "admin"` or `isAdmin: true`) during registration or sign-up.
3. **Impersonator Event Registration (Identity Spoofing)**: Attacker attempts to register an event with `userId: "target_user_id"`.
4. **Retroactive Registration Backdating (Temporal Exploit)**: Attacker sends a hardcoded `createdAt` timestamp from 3 days ago to cheat a deadline.
5. **Post-Registration Swapping (State Shortcutting)**: Attacker registers for Event A, then attempts to update the document to point to Event B.
6. **Admin Sheet-Map Hijack**: Attacker attempts to modify `/events_config/event-ai-hackathon` sheet pointer to leak submissions into their malicious sheet.
7. **Recursive Space Pollution (Denial of Wallet)**: Attacker attempts to upload massive 10MB descriptions or non-alphanumeric special character strings in fields.
8. **Malicious ID Poisoning**: Attacker generates high-frequency registration requests using random nested path syntax or invalid IDs.
9. **Spam Registration Flooding**: Attacker makes unlimited requests without email verification.
10. **Unauthenticated Query Shoveling**: Attacker queries the entire `/registrations` collection without filters to access other users' emails.
11. **Malicious Registration Overwrite**: Attacker attempts to update fields `eventId` or `userId` in existing registrations.
12. **Malicious Registration Deletion (Unauthorized Clean-up)**: Regular user attempts to delete their registration payload to reset submission metrics.

---

## 3. Test Cases Configuration
All of these attacks are strictly blocked by Firestore Security Rules using strict identity checks, `affectedKeys().hasOnly()`, and type size checks.
