variable "subscription_id" {
  description = "Azure subscription ID"
  type        = string
}

variable "resource_group_name" {
  type    = string
  default = "video-portal-rg"
}

variable "location" {
  type    = string
  default = "eastasia"
}

variable "dockerhub_username" {
  type    = string
  default = "nisuliweerasinghe"
}

variable "image_tag" {
  description = "Docker image build tag"
  type        = string
}

variable "vm_size" {
  type    = string
  default = "Standard_B2als_v2"
}

variable "ssh_public_key" {
  description = "SSH public key for Azure VM"
  type        = string
}

variable "ssh_source_ip" {
  description = "Allowed public IP address for SSH access"
  type        = string
}
