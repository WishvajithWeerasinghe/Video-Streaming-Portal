output "public_ip_address" {
  value = azurerm_public_ip.public_ip.ip_address
}

output "application_url" {
  value = "http://${azurerm_public_ip.public_ip.ip_address}"
}

output "ssh_command" {
  value = "ssh -i ~/.ssh/video-portal-key azureuser@${azurerm_public_ip.public_ip.ip_address}"
}
