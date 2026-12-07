terraform {
  backend "azurerm" {
    resource_group_name  = "video-portal-rg"
    storage_account_name = "videoportaltf2026"
    container_name       = "tfstate"
    key                  = "terraform.tfstate"

    use_azuread_auth = true
    use_cli          = true
  }
}
