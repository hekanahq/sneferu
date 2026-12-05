# Hekana API the CLI needs

`sneferu list`, `share`, `open` and `delete` call the developer API with the key from `sneferu login`. This file lists what each one calls, so the server and the CLI stay in step. Every path is under the API base (`https://api.hekana.com/api/v1`) and takes `Authorization: Bearer hk_dev_…`. Replies may be wrapped as `{ "success": true, "data": … }`; the CLI reads both forms.

## Exists today

| Call | Used by | Reply |
| - | - | - |
| `GET /developer/whoami` | `whoami`, `open` | `{ email, keyName, keyPrefix, devStore: { url } \| null }` |
| `GET /developer/themes` | `list`, `share`, `open preview`, `delete` | `[{ slug, createdAt, versions: [{ id, version, status, createdAt, reviewNote }] }]`, versions newest first |
| `POST /developer/themes/:slug/versions` | `push` | see the publishing guide |
| `POST /developer/dev-store/theme` | `push --dev-store` | `{ publicationId, revision, storeUrl }` |

## Added on Hekana branch `feat/developer-theme-share-delete`

Both endpoints below exist on that branch (not yet on master at the time of writing). The CLI calls them as written.

### Share link

`POST /developer/themes/:slug/versions/:versionId/share`

Request: `{ "expiresInDays": 7 }` (the CLI always sends 7; the server may cap it).

Reply `200`: `{ "url": "https://…", "expiresAt": "2026-12-12T10:00:00Z", "shareId": "…" }`

- `url` is `https`, signed, and shows the version on a sample store, read only. The page sends `X-Robots-Tag: noindex`.
- 404 when the slug or version is not the caller's; 409 for a rejected version.
- The developer can list and revoke links from the account page (`GET`/`DELETE /developer/shares`, not used by the CLI).

### Delete a version

`DELETE /developer/themes/:slug/versions/:versionId`

Reply `200`: `{ "deleted": true }`

- Allowed only when the version status is `in_review` and it is not installed anywhere; otherwise 409 with a message.
- 404 when the slug or version is not the caller's.
