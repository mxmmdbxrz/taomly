# One-time setup so the database can wake the send-push function.
# Creates a random secret and stores it in TWO places (never printed, never saved to a file):
#   1. the send-push function's secrets (PUSH_FUNCTION_SECRET)
#   2. Supabase Vault (push_function_secret + push_function_url), read by the database
# Run from the repo root in a PowerShell terminal:   & .\scripts\setup-push-secret.ps1
# Safe to run again: it replaces the old secret in both places.

$ErrorActionPreference = 'Stop'
$projectRef = 'cjkqilalfaociyrbnphk'
$functionUrl = "https://$projectRef.supabase.co/functions/v1/send-push"

$bytes = New-Object byte[] 32
[System.Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
$secret = -join ($bytes | ForEach-Object { $_.ToString('x2') })

Write-Host '1/2 Saving the secret for the send-push function...'
npx.cmd supabase secrets set "PUSH_FUNCTION_SECRET=$secret" --yes | Out-Null

Write-Host '2/2 Saving the secret and URL in Supabase Vault...'
$sql = @"
delete from vault.secrets where name in ('push_function_secret', 'push_function_url');
select vault.create_secret('$secret', 'push_function_secret', 'Shared secret for the send-push edge function');
select vault.create_secret('$functionUrl', 'push_function_url', 'send-push edge function URL');
"@
npx.cmd supabase db query --remote --yes $sql | Out-Null

$secret = $null
Write-Host 'Done. The database can now wake the send-push function.'
