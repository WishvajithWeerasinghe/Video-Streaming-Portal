pipeline {
    agent { label 'rootless-docker' }

    options {
        disableConcurrentBuilds()
    }

    parameters {
        booleanParam(
            name: 'UPLOAD_TERRAFORM',
            defaultValue: false,
            description: 'Upload Terraform files to Azure'
        )
    }

    environment {
        CLIENT_IMAGE = "nisuliweerasinghe/video-portal-client"
        SERVER_IMAGE = "nisuliweerasinghe/video-portal-server"
    }

    stages {
        stage('Checkout') {
            steps {
                checkout scm
            }
        }

        stage('Build Images') {
            steps {
                sh 'docker build -t $CLIENT_IMAGE:$BUILD_NUMBER -t $CLIENT_IMAGE:latest ./client'
                sh 'docker build -t $SERVER_IMAGE:$BUILD_NUMBER -t $SERVER_IMAGE:latest ./server'
            }
        }

        stage('Push to Docker Hub') {
            steps {
                withCredentials([usernamePassword(
                    credentialsId: 'DOCKER_HUB',
                    usernameVariable: 'DOCKER_USER',
                    passwordVariable: 'DOCKER_PASS'
                )]) {
                    sh '''
                        set +x
                        printf '%s' "$DOCKER_PASS" |
                            docker login -u "$DOCKER_USER" --password-stdin
                    '''

                    sh 'docker push $CLIENT_IMAGE:$BUILD_NUMBER'
                    sh 'docker push $CLIENT_IMAGE:latest'
                    sh 'docker push $SERVER_IMAGE:$BUILD_NUMBER'
                    sh 'docker push $SERVER_IMAGE:latest'
                }
            }
        }

        stage('Upload Terraform Files to Azure') {
            when {
                expression {
                    return params.UPLOAD_TERRAFORM
                }
            }

            steps {
                withCredentials([
                    string(
                        credentialsId: 'AZURE_CLIENT_ID',
                        variable: 'ARM_CLIENT_ID'
                    ),
                    string(
                        credentialsId: 'AZURE_CLIENT_SECRET',
                        variable: 'ARM_CLIENT_SECRET'
                    ),
                    string(
                        credentialsId: 'AZURE_TENANT_ID',
                        variable: 'ARM_TENANT_ID'
                    ),
                    string(
                        credentialsId: 'AZURE_SUBSCRIPTION_ID',
                        variable: 'ARM_SUBSCRIPTION_ID'
                    )
                ]) {
                    sh '''
                        set -eu
                        set +x

                        export AZURE_CONFIG_DIR="$(mktemp -d)"
                        trap 'rm -rf "$AZURE_CONFIG_DIR"' EXIT

                        echo "Logging into Azure..."

                        az login --service-principal \
                            --username "$ARM_CLIENT_ID" \
                            --password "$ARM_CLIENT_SECRET" \
                            --tenant "$ARM_TENANT_ID" \
                            --output none

                        az account set \
                            --subscription "$ARM_SUBSCRIPTION_ID"

                        echo "Uploading Terraform files..."

                        az storage blob upload-batch \
                            --account-name videoportaltf2026 \
                            --destination terraform-files \
                            --source terraform \
                            --pattern "*.tf" \
                            --auth-mode login \
                            --overwrite true

                        echo "Verifying uploaded files..."

                        az storage blob list \
                            --account-name videoportaltf2026 \
                            --container-name terraform-files \
                            --auth-mode login \
                            --query "[].name" \
                            --output table

                        echo "Terraform upload completed!"
                    '''
                }
            }
        }
    }

    post {
        always {
            sh 'docker logout || true'
        }
    }
}
