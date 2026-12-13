$ErrorActionPreference = 'Stop'

$projectRoot = Split-Path -Parent $PSScriptRoot
$envPath = Join-Path $projectRoot '.env'
$templatePath = Join-Path $projectRoot '.env.example'

if (Test-Path $envPath) {
    throw 'An .env file already exists. It was not changed.'
}
if (-not (Test-Path $templatePath)) {
    throw '.env.example is missing.'
}

function New-RandomSecret {
    $bytes = New-Object byte[] 32
    $generator = [System.Security.Cryptography.RandomNumberGenerator]::Create()
    try {
        $generator.GetBytes($bytes)
    }
    finally {
        $generator.Dispose()
    }
    return [Convert]::ToBase64String($bytes).TrimEnd('=').Replace('+', '-').Replace('/', '_')
}

$authType = $env:DB_AUTH_TYPE
if ([string]::IsNullOrWhiteSpace($authType)) {
    $authType = Read-Host 'Database authentication [windows/sql] (default windows)'
}
if ([string]::IsNullOrWhiteSpace($authType)) { $authType = 'windows' }
$authType = $authType.Trim().ToLowerInvariant()
if ($authType -notin @('windows', 'sql')) {
    throw 'Choose either windows or sql authentication.'
}

$content = Get-Content -LiteralPath $templatePath -Raw
$content = $content.Replace('DB_AUTH_TYPE=windows', "DB_AUTH_TYPE=$authType")
if ($authType -eq 'windows') {
    $content = $content.Replace('DB_USER=sa', 'DB_USER=')
}
else {
    $dbUser = Read-Host 'SQL Server DB_USER (default sa)'
    if ([string]::IsNullOrWhiteSpace($dbUser)) { $dbUser = 'sa' }
    $content = $content.Replace('DB_USER=sa', "DB_USER=$dbUser")

    $securePassword = Read-Host 'SQL Server DB_PASSWORD (input is hidden)' -AsSecureString
    if ($securePassword.Length -lt 12) {
        $securePassword.Dispose()
        throw 'DB_PASSWORD must be at least 12 characters.'
    }

    $passwordPointer = [IntPtr]::Zero
    try {
        $passwordPointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($securePassword)
        $dbPassword = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($passwordPointer)
    }
    finally {
        if ($passwordPointer -ne [IntPtr]::Zero) {
            [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($passwordPointer)
        }
        $securePassword.Dispose()
    }

    $frequencies = @{}
    foreach ($character in $dbPassword.ToCharArray()) {
        $key = [string]$character
        if (-not $frequencies.ContainsKey($key)) { $frequencies[$key] = 0 }
        $frequencies[$key]++
    }
    $entropyBits = 0.0
    foreach ($count in $frequencies.Values) {
        $probability = $count / $dbPassword.Length
        $entropyBits -= $probability * [Math]::Log($probability, 2) * $dbPassword.Length
    }
    if ($entropyBits -lt 45) {
        $dbPassword = $null
        throw 'DB_PASSWORD does not meet the API minimum entropy requirement. Use a stronger SQL password.'
    }

    $escapedPassword = $dbPassword.Replace('\', '\\').Replace('"', '\"')
    $content = $content.Replace('DB_PASSWORD=', 'DB_PASSWORD="' + $escapedPassword + '"')
    $dbPassword = $null
}

$content = [regex]::Replace($content, '(?m)^JWT_ACCESS_SECRET=.*$', "JWT_ACCESS_SECRET=$(New-RandomSecret)")
$content = [regex]::Replace($content, '(?m)^JWT_REFRESH_SECRET=.*$', "JWT_REFRESH_SECRET=$(New-RandomSecret)")
$content = [regex]::Replace($content, '(?m)^OTP_PEPPER=.*$', "OTP_PEPPER=$(New-RandomSecret)")
[System.IO.File]::WriteAllText($envPath, $content, [System.Text.UTF8Encoding]::new($false))
Write-Host ".env created using $authType authentication with generated application secrets. No SQL password was displayed."
Write-Host 'Review DB_SERVER, DB_INSTANCE, DB_PORT, and DB_USER if your SQL Server differs from the example.'