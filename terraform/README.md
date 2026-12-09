# Hosting on AWS

This Terraform publishes the site at **https://benchmark.centralcodestation.com**. It creates:

- a private S3 bucket that holds the site files
- a CloudFront distribution that serves the bucket over HTTPS
- an ACM certificate for the subdomain, validated through Route 53
- Route 53 `A` / `AAAA` records that point the subdomain to CloudFront
- an IAM role that the GitHub Actions workflow
  ([.github/workflows/deploy.yml](../.github/workflows/deploy.yml)) uses to deploy.
  It signs in through GitHub OIDC, so no AWS keys are stored in GitHub.

Terraform and the AWS CLI run in Docker. You don't need to install either one.

## Before you start

- `centralcodestation.com` must be a **public hosted zone in Route 53** in the same
  AWS account. If its DNS is hosted somewhere else, `plan` fails because it can't find the zone.
- You need AWS credentials that can manage S3, CloudFront, ACM, Route 53 and IAM.
- To change the subdomain, region, repository or branch, edit the defaults in
  [variables.tf](variables.tf). Defaults: subdomain `benchmark`, region `eu-central-1`,
  repository `ognjanovski-playground/llm-model-game-benchmark`, branch `main`.

Run every command below from this `terraform/` folder.

## 1. Credentials

```sh
cp .env.example .env
# then fill in AWS_ACCESS_KEY_ID and AWS_SECRET_ACCESS_KEY in .env
```

`.env` is gitignored.

## 2. Build the tools image

Builds an image with Terraform and the AWS CLI:

```sh
docker build -t benchmark-terraform .
```

Optional: check that the credentials work.

```sh
docker run --rm --env-file .env --entrypoint aws benchmark-terraform sts get-caller-identity
```

## 3. Init

```sh
docker run --rm -it --env-file .env -v "$PWD":/work benchmark-terraform init
```

## 4. Plan

```sh
docker run --rm -it --env-file .env -v "$PWD":/work benchmark-terraform plan -out=tfplan
```

If `plan` fails because a GitHub OIDC provider already exists in the account (an
account can only have one), add `-var=create_github_oidc_provider=false` to this
command. Then the existing provider is used.

## 5. Apply

```sh
docker run --rm -it --env-file .env -v "$PWD":/work benchmark-terraform apply tfplan
```

The first apply takes about 5–15 minutes, mostly while CloudFront deploys and the
certificate is validated.

To print the outputs again later:

```sh
docker run --rm -it --env-file .env -v "$PWD":/work benchmark-terraform output
```

## 6. Connect GitHub

In the GitHub repository, go to **Settings → Secrets and variables → Actions → Variables**.
Add these four **repository variables**, using the values from the `apply` output:

| Variable | Output |
|---|---|
| `AWS_DEPLOY_ROLE_ARN` | `AWS_DEPLOY_ROLE_ARN` |
| `AWS_REGION` | `AWS_REGION` |
| `S3_BUCKET` | `S3_BUCKET` |
| `CLOUDFRONT_DISTRIBUTION_ID` | `CLOUDFRONT_DISTRIBUTION_ID` |

None of these values are secret, so variables are enough. You don't need secrets.

## Deploying

Every push to `main` runs the **Deploy** workflow. You can also start it by hand from the
Actions tab. The workflow:

1. checks that the site's scripts parse
2. copies `index.html`, `results.js`, `site/` and `models/` into `dist/`
3. syncs `dist/` to the bucket, removing files that are no longer in the repo
4. clears the CloudFront cache

Only runs from the `main` branch can take the deploy role. Runs from other branches
or forks fail at the AWS sign-in step.

## State

Terraform keeps its state in `terraform.tfstate` in this folder. The file is gitignored
and exists only on your machine. **Keep it safe**: without it, Terraform can't update or
remove these resources. To share the state or keep it somewhere safer, add an S3
`backend` block to [versions.tf](versions.tf).

## Tearing down

Empty the bucket first. Terraform won't delete a bucket that still has files in it.

```sh
docker run --rm --env-file .env --entrypoint aws benchmark-terraform s3 rm s3://benchmark.centralcodestation.com --recursive
docker run --rm -it --env-file .env -v "$PWD":/work benchmark-terraform destroy
```
