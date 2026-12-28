terraform {
  required_version = ">= 1.5.0, < 2.0.0"
  required_providers {
    cloudflare = {
      source  = "cloudflare/cloudflare"
      version = "~> 5.0"
    }
  }
}

variable "account_id" {
  type        = string
  description = "Cloudflare account for the isolated Researchfold production database."
  validation {
    condition     = can(regex("^[0-9a-f]{32}$", var.account_id))
    error_message = "Use the 32-character Cloudflare account ID."
  }
}

resource "cloudflare_d1_database" "production" {
  account_id = var.account_id
  name       = "researchfold-production"

  lifecycle {
    prevent_destroy = true
  }
}

output "researchfold_d1_id" {
  value = cloudflare_d1_database.production.id
}
