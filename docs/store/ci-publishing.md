# Publishing to the Chrome Web Store from GitHub Actions

Pushing a version tag (`0.1.1`) runs `.github/workflows/release.yml`: tests, build, a GitHub
release with the zip, upload to the Chrome Web Store through API v2, submission for review.

Authentication is keyless: GitHub's OIDC token is exchanged, through Workload Identity
Federation, for a short-lived token of a Google service account that is linked to the
publisher in the Developer Dashboard. Nothing secret is stored in GitHub, and only tag
pushes of this repository can obtain the token.

One-time setup, about 15 minutes. You need the Google account that owns the publisher, with
2-Step Verification, and the [gcloud CLI](https://cloud.google.com/sdk/docs/install).

## 1. Google Cloud: project, API, service account

```bash
PROJECT_ID=hookwise-release          # any free project id
REPO=maurosala/hookwise

gcloud projects create "$PROJECT_ID"
gcloud config set project "$PROJECT_ID"
gcloud services enable chromewebstore.googleapis.com iamcredentials.googleapis.com sts.googleapis.com iam.googleapis.com

gcloud iam service-accounts create cws-publisher --display-name="Chrome Web Store publisher"
SA="cws-publisher@$PROJECT_ID.iam.gserviceaccount.com"
```

## 2. Google Cloud: trust GitHub for this repository's tags only

```bash
gcloud iam workload-identity-pools create github --location=global --display-name="GitHub Actions"

gcloud iam workload-identity-pools providers create-oidc hookwise \
  --location=global --workload-identity-pool=github \
  --issuer-uri="https://token.actions.githubusercontent.com" \
  --attribute-mapping="google.subject=assertion.sub,attribute.repository=assertion.repository,attribute.ref=assertion.ref" \
  --attribute-condition="assertion.repository=='$REPO' && assertion.ref.startsWith('refs/tags/')"

PROJECT_NUMBER=$(gcloud projects describe "$PROJECT_ID" --format='value(projectNumber)')
MEMBER="principalSet://iam.googleapis.com/projects/$PROJECT_NUMBER/locations/global/workloadIdentityPools/github/attribute.repository/$REPO"

gcloud iam service-accounts add-iam-policy-binding "$SA" --role=roles/iam.workloadIdentityUser --member="$MEMBER"
gcloud iam service-accounts add-iam-policy-binding "$SA" --role=roles/iam.serviceAccountTokenCreator --member="$MEMBER"

echo "GCP_WIF_PROVIDER=projects/$PROJECT_NUMBER/locations/global/workloadIdentityPools/github/providers/hookwise"
echo "CWS_SERVICE_ACCOUNT=$SA"
```

Keep the two printed values for step 4.

## 3. Developer Dashboard: link the service account

1. https://chrome.google.com/webstore/devconsole → **Account**.
2. In the service account section, add the `CWS_SERVICE_ACCOUNT` email and save. Only one
   service account can be linked per publisher.
3. Note the **publisher ID** (Account / Publisher settings) and the **item ID** of Hookwise
   (its 32-character ID, on the item's Package page).

## 4. GitHub: repository variables

They are identifiers, not secrets. Settings → Secrets and variables → Actions → Variables,
or:

```bash
gh variable set GCP_WIF_PROVIDER    --body "projects/.../providers/hookwise"
gh variable set CWS_SERVICE_ACCOUNT --body "cws-publisher@hookwise-release.iam.gserviceaccount.com"
gh variable set CWS_PUBLISHER_ID    --body "<publisher id>"
gh variable set CWS_EXTENSION_ID    --body "<item id>"
```

Optional: in Settings → Environments → `chrome-web-store` (created by the first run) add
yourself as a required reviewer, so every submission waits for a click.

## Releasing

```bash
npm version patch --no-git-tag-version   # or edit "version" in package.json
git commit -am "chore: release 0.1.1"
git tag -a 0.1.1 -m "Hookwise 0.1.1"
git push && git push origin 0.1.1
```

The run fails, without submitting anything, when:

- the tag differs from `package.json` (bump the version, then tag);
- tests or the build fail;
- a previous version is **still in review**: wait for the outcome, or set the variable
  `CWS_REPLACE_PENDING=true` to cancel that submission and send the new one, then re-run.

Notes:

- The API cannot create items or change visibility: the first version (0.1.0) went through
  the dashboard, and later ones keep the same visibility.
- A version approved by review goes live at once (`DEFAULT_PUBLISH`).
- Listing texts and images are not sent by the API: change them in the dashboard.
