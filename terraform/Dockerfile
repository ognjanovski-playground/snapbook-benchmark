# Terraform plus the AWS CLI, so neither has to be installed locally.
FROM hashicorp/terraform:1.12.2

RUN apk add --no-cache aws-cli

WORKDIR /work
ENTRYPOINT ["terraform"]
