# Unassigned STAFF test user

`scripts/create-unassigned-staff-fixture.js` creates one local development/test `User` without a store or membership. It does not change an existing user, create a store, or add a membership. The script refuses production, non-loopback hosts, and database names that do not end in `_dev`, `_development`, or `_test`.

In PowerShell, set the local database connection in `.env` or the current terminal, then supply a new email and a password you choose for this fixture:

```powershell
$env:ORBIT_FIXTURE_STAFF_EMAIL = 'staff-fixture-unique@example.test'
$env:ORBIT_FIXTURE_STAFF_PASSWORD = 'choose-a-local-test-password'
node --env-file-if-exists=.env .\scripts\create-unassigned-staff-fixture.js
```

The command prints the created email and user ID, not the password or database connection. Keep the password in your local terminal; do not commit it.

## Manual two-window check

1. In browser window A, sign in as the store OWNER and open `/#SCR15`.
2. Add the fixture by its full email. The action only creates a STAFF membership; it does not create credentials or send an invitation.
3. In browser window B, sign in with the fixture email and the password you supplied. This works after the membership is active.
4. In window A, turn the STAFF membership off. Requests in window B should now return to the sign-in flow. Turn the membership back on and sign in again in window B; the old cookie should still fail and the new session should work.
5. To check cross-store protection, sign in as an OWNER of another store in a separate browser profile and try to update the first store's membership ID. The API should return 404.
