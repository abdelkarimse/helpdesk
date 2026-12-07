# auth-ui — Smart Helpdesk login theme for Keycloak 26

A Keycloak **login theme** packaged as a provider JAR. It rebrands the sign-in,
registration, forgot-password, OTP and error screens to the Smart Helpdesk brand guide
(Montserrat, blue palette, orange accent at 10%) so they match `smart-helpdesk-ui`.

## Design decisions

- **CSS-only, no `.ftl` overrides.** The theme inherits every template from
  `keycloak.v2`, so Keycloak patch upgrades cannot break the markup. All the
  branding lives in `auth.css` + `messages_*.properties`. Add a `login.ftl` only
  if you need to change the HTML *structure* (see "Going further").
- **`styles` replaces the parent list**, so `theme.properties` lists the parent's
  `css/login.css` first and `css/auth.css` last.
- Selectors target real elements (`input[type="password"]`, `#kc-page-title`)
  alongside PatternFly classes, so a PatternFly class rename degrades instead of
  wiping the styling.
- Contrast follows the brand guide: Dark Blue on white for text (7.25:1), Primary
  Blue for buttons and links (4.82:1), orange only as a 4px accent bar — never
  behind text.

## Layout

```
auth-ui/
├── pom.xml                                   # optional, for `mvn package`
├── build.sh                                  # jar-only build, no Maven needed
└── src/main/resources/
    ├── META-INF/
    │   └── keycloak-themes.json              # registers theme "helpdesk", type login
    └── theme/helpdesk/login/
        ├── theme.properties                  # parent, stylesheet list, locales
        ├── messages/
        │   ├── messages_en.properties        # label overrides (EN)
        │   └── messages_fr.properties        # label overrides (FR)
        └── resources/
            ├── css/auth.css                  # the whole brand layer
            ├── js/auth.js                    # autofocus + password reveal
            └── img/helpdesk.png              # header logo, 1024x1024
```

## Build

### 1. Check the logo

The header mark ships with the theme, so there is nothing to copy in:

```bash
ls auth-ui/src/main/resources/theme/helpdesk/login/resources/img/helpdesk.png
```

`build.sh` warns if it is missing; without it the layout still works — only the
header mark is blank. To swap it, drop a replacement in at the same path and keep
the slot square (see `resources/img/README.md`).

### 2. Package the JAR

```bash
./auth-ui/build.sh          # -> auth-ui/helpdesk-auth-ui.jar
# or
cd auth-ui && mvn clean package   # -> target/helpdesk-auth-ui.jar
```

Verify the two entries sit at the archive root:

```bash
jar tf auth-ui/helpdesk-auth-ui.jar | grep -E 'keycloak-themes.json|theme.properties'
# META-INF/keycloak-themes.json
# theme/helpdesk/login/theme.properties
```

### 3. Mount it into Keycloak

```yaml
# infra/compose.yml
keycloak:
  image: quay.io/keycloak/keycloak:26.0
  container_name: helpdesk-keycloak
  command: start-dev
  ports:
    - "8180:8080"
  volumes:
    - ../auth-ui/helpdesk-auth-ui.jar:/opt/keycloak/providers/helpdesk-auth-ui.jar:ro
```

```bash
docker compose up -d --force-recreate keycloak
docker logs helpdesk-keycloak | grep -iE 'theme|error'   # expect no theme errors
```

### 4. Activate it

Admin console → your realm → **Realm settings → Themes → Login theme → `helpdesk`** → Save.
Then open `http://localhost:8180/realms/<realm>/account` and confirm `auth.css`
returns 200 in the network tab.

## Verify the parent stylesheet

`styles=` overrides the parent's list, so if a future Keycloak renames
`css/login.css` the base layout disappears. Check the real value any time:

```bash
docker exec helpdesk-keycloak sh -c \
  'cat /opt/keycloak/lib/../themes/keycloak.v2/login/theme.properties 2>/dev/null || \
   find /opt/keycloak -path "*keycloak.v2/login/theme.properties"'
```

Whatever that file lists under `styles=` must appear before `css/auth.css` in
`theme.properties`.

## Dev loop (no rebuild per change)

Mount the theme directory instead of the JAR and disable the theme cache:

```yaml
command: start-dev --spi-theme-static-max-age=-1 --spi-theme-cache-themes=false --spi-theme-cache-templates=false
volumes:
  - ../auth-ui/src/main/resources/theme:/opt/keycloak/themes:ro
```

Edit `auth.css`, hard-reload the browser, done.

## Going further

- **Structural changes** (split-screen hero, custom field order): copy
  `login.ftl` out of the running container and edit the copy —
  `docker cp helpdesk-keycloak:/opt/keycloak/themes/keycloak.v2/login/login.ftl \
   src/main/resources/theme/helpdesk/login/`. Pin the Keycloak image tag when you
  do this; the template is version-coupled.
- **Custom auth logic** (SMS/OTP, header validation) is a separate concern: add
  `src/main/java/com/helpdesk/auth/*.java` plus
  `META-INF/services/org.keycloak.authentication.AuthenticatorFactory`, and give
  `pom.xml` a `provided`-scope `keycloak-server-spi` dependency.
