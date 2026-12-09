variable "aws_region" {
  description = "Region for the S3 bucket."
  type        = string
  default     = "eu-central-1"
}

variable "domain" {
  description = "Root domain. Must already be a public hosted zone in Route 53."
  type        = string
  default     = "centralcodestation.com"
}

variable "subdomain" {
  description = "Subdomain to create, e.g. \"benchmark\" gives benchmark.centralcodestation.com."
  type        = string
  default     = "benchmark"
}

variable "github_repo" {
  description = "GitHub repository (owner/name) allowed to deploy."
  type        = string
  default     = "ognjanovski-playground/llm-model-game-benchmark"
}

variable "github_branch" {
  description = "Branch whose workflow runs may deploy."
  type        = string
  default     = "main"
}

variable "create_github_oidc_provider" {
  description = "Create the GitHub OIDC provider. Set to false if the AWS account already has one (an account can only have one)."
  type        = bool
  default     = true
}
