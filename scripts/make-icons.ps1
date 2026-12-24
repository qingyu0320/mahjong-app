# 生成 PWA 图标：绿色满底 + 白色麻将牌 + 红色「中」
Add-Type -AssemblyName System.Drawing

function New-Icon([int]$size, [string]$path) {
  $bmp = [System.Drawing.Bitmap]::new($size, $size)
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = 'AntiAlias'
  $g.TextRenderingHint = 'AntiAlias'

  # 绿色满底（麻将桌布绿）
  $g.Clear([System.Drawing.Color]::FromArgb(255, 14, 122, 69))

  # 白色麻将牌（圆角矩形，竖向）
  $tileW = [int]($size * 0.46)
  $tileH = [int]($size * 0.62)
  $tx = [int](($size - $tileW) / 2)
  $ty = [int](($size - $tileH) / 2)
  $r = [int]($tileW * 0.14)
  $path2d = [System.Drawing.Drawing2D.GraphicsPath]::new()
  $path2d.AddArc($tx, $ty, 2 * $r, 2 * $r, 180, 90)
  $path2d.AddArc($tx + $tileW - 2 * $r, $ty, 2 * $r, 2 * $r, 270, 90)
  $path2d.AddArc($tx + $tileW - 2 * $r, $ty + $tileH - 2 * $r, 2 * $r, 2 * $r, 0, 90)
  $path2d.AddArc($tx, $ty + $tileH - 2 * $r, 2 * $r, 2 * $r, 90, 90)
  $path2d.CloseFigure()
  $g.FillPath([System.Drawing.SolidBrush]::new([System.Drawing.Color]::FromArgb(255, 247, 243, 232)), $path2d)

  # 红色「中」
  $font = [System.Drawing.Font]::new('Microsoft YaHei', [float]($tileH * 0.52), [System.Drawing.FontStyle]::Bold)
  $fmt = [System.Drawing.StringFormat]::new()
  $fmt.Alignment = [System.Drawing.StringAlignment]::Center
  $fmt.LineAlignment = [System.Drawing.StringAlignment]::Center
  $g.DrawString('中', $font, [System.Drawing.SolidBrush]::new([System.Drawing.Color]::FromArgb(255, 211, 58, 44)), [System.Drawing.RectangleF]::new($tx, $ty, $tileW, $tileH), $fmt)

  $g.Dispose()
  $bmp.Save($path, [System.Drawing.Imaging.ImageFormat]::Png)
  $bmp.Dispose()
  Write-Host "generated $path"
}

New-Icon 192 'D:\ma_app\pwa-192.png'
New-Icon 512 'D:\ma_app\pwa-512.png'
New-Icon 180 'D:\ma_app\apple-touch-icon.png'
