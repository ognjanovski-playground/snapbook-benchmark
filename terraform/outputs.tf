output "url" {
  value = "https://${local.fqdn}"
}

# The three values below go into the GitHub repo variables (see README.md).

output "AWS_DEPLOY_ROLE_ARN" {
  value = aws_iam_role.deploy.arn
}

output "S3_BUCKET" {
  value = aws_s3_bucket.site.id
}

output "CLOUDFRONT_DISTRIBUTION_ID" {
  value = aws_cloudfront_distribution.site.id
}

output "AWS_REGION" {
  value = var.aws_region
}
