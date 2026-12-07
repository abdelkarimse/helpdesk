# Theme images

| File            | Used by                                   | Shipped as              |
| --------------- | ----------------------------------------- | ----------------------- |
| `helpdesk.png`  | `#kc-header-wrapper::before` in `auth.css` | 1024x1024 RGBA, ~492 KB |

The login header renders it at 104x104 CSS px, so 1024px is far more than the
page needs — ~492 KB on every sign-in load. Downscaling to 416px wide (4x
density for retina) cuts it to a few tens of KB with no visible difference:

```bash
magick helpdesk.png -resize 416x416 -strip \
       -define png:compression-level=9 helpdesk.png
```

Aspect ratio is preserved (`background-size: contain`), so the slot in
`auth.css` must stay square at 1:1 — change both `width` and `height` together.
It is also referenced by `logo=img/helpdesk.png` in `theme.properties`; keep the
two in sync if you rename the file.
