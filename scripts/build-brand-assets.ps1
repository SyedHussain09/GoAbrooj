param(
  [Parameter(Mandatory = $true)]
  [string]$Source
)

$ErrorActionPreference = "Stop"
Add-Type -AssemblyName System.Drawing

$projectRoot = Split-Path -Parent $PSScriptRoot
$outputDirectory = Join-Path $projectRoot "apps\web\public\brand"
New-Item -ItemType Directory -Force -Path $outputDirectory | Out-Null

$originalDestination = Join-Path $outputDirectory "goabrooj-logo.png"
Copy-Item -LiteralPath $Source -Destination $originalDestination -Force

function New-Canvas([int]$width, [int]$height, [System.Drawing.Color]$background) {
  $canvas = [System.Drawing.Bitmap]::new(
    $width,
    $height,
    [System.Drawing.Imaging.PixelFormat]::Format24bppRgb
  )
  $canvas.SetResolution(96, 96)
  $graphics = [System.Drawing.Graphics]::FromImage($canvas)
  $graphics.Clear($background)
  $graphics.Dispose()
  return $canvas
}

function Set-HighQuality([System.Drawing.Graphics]$graphics) {
  $graphics.CompositingQuality = [System.Drawing.Drawing2D.CompositingQuality]::HighQuality
  $graphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $graphics.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
  $graphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
}

function Save-ResizedPng(
  [System.Drawing.Image]$image,
  [int]$width,
  [int]$height,
  [string]$path
) {
  $canvas = New-Canvas $width $height ([System.Drawing.Color]::White)
  $graphics = [System.Drawing.Graphics]::FromImage($canvas)
  Set-HighQuality $graphics
  $graphics.DrawImage(
    $image,
    [System.Drawing.Rectangle]::new(0, 0, $width, $height),
    0,
    0,
    $image.Width,
    $image.Height,
    [System.Drawing.GraphicsUnit]::Pixel
  )
  $graphics.Dispose()
  $canvas.Save($path, [System.Drawing.Imaging.ImageFormat]::Png)
  $canvas.Dispose()
}

$sourceBitmap = [System.Drawing.Bitmap]::FromFile($originalDestination)

Save-ResizedPng $sourceBitmap 512 512 (Join-Path $outputDirectory "goabrooj-logo-512.png")

# Preserve the supplied artwork exactly while isolating the GA/globe symbol for
# small favicon and navigation contexts where the full wordmark would be unreadable.
$markCanvas = New-Canvas 700 700 ([System.Drawing.Color]::White)
$markGraphics = [System.Drawing.Graphics]::FromImage($markCanvas)
Set-HighQuality $markGraphics
$sourceCrop = [System.Drawing.Rectangle]::new(292, 205, 675, 550)
$markDestination = [System.Drawing.Rectangle]::new(12, 75, 675, 550)
$markGraphics.DrawImage(
  $sourceBitmap,
  $markDestination,
  $sourceCrop.X,
  $sourceCrop.Y,
  $sourceCrop.Width,
  $sourceCrop.Height,
  [System.Drawing.GraphicsUnit]::Pixel
)
$markGraphics.Dispose()

Save-ResizedPng $markCanvas 512 512 (Join-Path $outputDirectory "goabrooj-mark-512.png")
Save-ResizedPng $markCanvas 192 192 (Join-Path $outputDirectory "goabrooj-mark-192.png")
Save-ResizedPng $markCanvas 180 180 (Join-Path $outputDirectory "apple-touch-icon.png")
Save-ResizedPng $markCanvas 64 64 (Join-Path $outputDirectory "goabrooj-mark-64.png")
Save-ResizedPng $markCanvas 48 48 (Join-Path $outputDirectory "goabrooj-mark-48.png")

# Compose a deterministic social card around the supplied logo. This avoids
# generative changes to brand lettering or symbols.
$social = New-Canvas 1200 630 ([System.Drawing.Color]::FromArgb(6, 28, 22))
$socialGraphics = [System.Drawing.Graphics]::FromImage($social)
Set-HighQuality $socialGraphics

$greenBrush = [System.Drawing.SolidBrush]::new([System.Drawing.Color]::FromArgb(213, 181, 95))
$mutedBrush = [System.Drawing.SolidBrush]::new([System.Drawing.Color]::FromArgb(183, 198, 191))
$whiteBrush = [System.Drawing.SolidBrush]::new([System.Drawing.Color]::FromArgb(249, 247, 239))
$goldBrush = [System.Drawing.SolidBrush]::new([System.Drawing.Color]::FromArgb(213, 181, 95))
$panelBrush = [System.Drawing.SolidBrush]::new([System.Drawing.Color]::White)

$socialGraphics.FillEllipse(
  [System.Drawing.SolidBrush]::new([System.Drawing.Color]::FromArgb(54, 22, 79, 60)),
  765,
  -190,
  560,
  560
)
$socialGraphics.FillRectangle($panelBrush, 806, 86, 320, 320)
$socialGraphics.DrawImage(
  $sourceBitmap,
  [System.Drawing.Rectangle]::new(806, 86, 320, 320)
)

$kickerFont = [System.Drawing.Font]::new("Segoe UI", 17, [System.Drawing.FontStyle]::Bold)
$titleFont = [System.Drawing.Font]::new("Segoe UI", 54, [System.Drawing.FontStyle]::Bold)
$bodyFont = [System.Drawing.Font]::new("Segoe UI", 20, [System.Drawing.FontStyle]::Regular)
$footerFont = [System.Drawing.Font]::new("Segoe UI", 16, [System.Drawing.FontStyle]::Bold)

$socialGraphics.DrawString(
  "PRIVATE CAREER INTELLIGENCE",
  $kickerFont,
  $greenBrush,
  [System.Drawing.PointF]::new(68, 72)
)
$socialGraphics.DrawString(
  "Build a career that travels well.",
  $titleFont,
  $whiteBrush,
  [System.Drawing.RectangleF]::new(64, 126, 670, 285)
)
$socialGraphics.DrawString(
  "Career planning  |  Study abroad  |  Work abroad",
  $bodyFont,
  $mutedBrush,
  [System.Drawing.RectangleF]::new(68, 430, 680, 78)
)
$socialGraphics.DrawString(
  "goabrooj.in",
  $footerFont,
  $goldBrush,
  [System.Drawing.PointF]::new(68, 557)
)

$socialGraphics.Dispose()
$social.Save(
  (Join-Path $projectRoot "apps\web\public\og.png"),
  [System.Drawing.Imaging.ImageFormat]::Png
)

$kickerFont.Dispose()
$titleFont.Dispose()
$bodyFont.Dispose()
$footerFont.Dispose()
$greenBrush.Dispose()
$mutedBrush.Dispose()
$whiteBrush.Dispose()
$goldBrush.Dispose()
$panelBrush.Dispose()
$social.Dispose()
$markCanvas.Dispose()
$sourceBitmap.Dispose()

Write-Output "GoAbrooj brand assets generated from the supplied source logo."
