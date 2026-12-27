# Security, Privacy and Family-Safety Checklist
Version 1.0

## Threat model
- Modified APK or tampered local database can fake local diamonds and entitlements. Local-first is not equivalent to high-security currency.
- Malicious game script might forge bridge messages; validate message origin, active session, type, size, transaction identifiers and payload.
- Misconfigured Firestore rules can leak reports, user profiles or permit admin settings writes.
- Exposed FCM service accounts/admin tokens in frontend would allow privileged actions.
- Children/families face extra risks from ads, tracking, external links and inappropriate content.

## Required protections
- Guest app works without account. Avoid collecting unnecessary personal data.
- Use encrypted OS keychain/keystore for secret tokens and limited auth data, not ordinary prefs storage.
- Only admin allowlisted UID plus verified email/role may change cloud config; role assignment out of clients.
- Deny unknown Firestore paths, set strict fields/types/limits, test multiple identities.
- Remote games executable code is never downloaded. Quiz data is schema-validated and reviewed.
- Store report text only with necessary metadata, retention/deletion policy, and abuse protections.
- Apply parental/child-directed consent/SDK policies and store disclosures before enabling live analytics/ads.
- No personalized child advertising; verify AdMob/Play requirements with current policy before shipping.
- Reject insecure external links from games and avoid secret logging.
- Explicitly allow users to delete profiles and understand account vs local data.
- Security review of account-wide 50-diamond welcome grant before claiming fraud resistance.
- Keep verified legal privacy policy, support contact and third-party asset licenses.

## Security test checklist
[ ] Normal user cannot write games/config/admins
[ ] Unverified admin cannot update restricted collections
[ ] Report owner cannot read other users' records
[ ] Game bridge cannot mutate wallet directly
[ ] Duplicate callbacks never duplicate rewards
[ ] Remote malformed config does not crash app
[ ] Source tree and build contain no private admin credentials
[ ] Ads disabled when eligibility/consent unresolved
