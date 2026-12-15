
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

        booleanParam(
            name: 'APPLY_TERRAFORM',
            defaultValue: false,
            description: 'Apply Terraform infrastructure changes'
        )
    }

    environment {
        CLIENT_IMAGE = "nisuliweerasinghe/video-portal-client"
        SERVER_IMAGE = "nisuliweerasinghe/video-portal-server"
        VM_IP = "20.2.32.5"
        VM_USER = "azureuser"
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
                        set -eu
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

        stage('Terraform Plan') {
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
                    ),
                    string(
                        credentialsId: 'TF_SSH_PUBLIC_KEY',
                        variable: 'TF_VAR_ssh_public_key'
                    ),
                    string(
                        credentialsId: 'TF_SSH_SOURCE_IP',
                        variable: 'TF_VAR_ssh_source_ip'
                    )
                ]) {
                    dir('terraform') {
                        sh '''
                            set -eu
                            set +x

                            export TF_IN_AUTOMATION=true
                            export ARM_USE_CLI=false
                            export ARM_USE_AZUREAD=true

                            export TF_VAR_subscription_id="$ARM_SUBSCRIPTION_ID"
                            export TF_VAR_image_tag="$BUILD_NUMBER"

                            echo "Initializing Terraform..."

                            terraform init \
                                -input=false \
                                -reconfigure \
                                -backend-config="use_cli=false"

                            echo "Validating Terraform configuration..."

                            terraform validate

                            echo "Creating Terraform plan..."

                            terraform plan \
                                -input=false \
                                -out=deployment.tfplan

                            echo "Terraform planning completed!"
                        '''
                    }
                }
            }
        }

        stage('Terraform Approval') {
            when {
                expression {
                    return params.APPLY_TERRAFORM
                }
            }

            steps {
                timeout(time: 15, unit: 'MINUTES') {
                    input message: 'Review Terraform plan. Approve infrastructure changes?',
                          ok: 'Apply Terraform'
                }
            }
        }

        stage('Terraform Apply') {
            when {
                expression {
                    return params.APPLY_TERRAFORM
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
                    dir('terraform') {
                        sh '''
                            set -eu
                            set +x

                            export TF_IN_AUTOMATION=true
                            export ARM_USE_CLI=false
                            export ARM_USE_AZUREAD=true

                            echo "Applying Terraform configuration..."

                            terraform apply \
                                -input=false \
                                deployment.tfplan

                            echo "Terraform apply completed!"
                        '''
                    }
                }
            }
        }

        stage('Deploy to Azure VM') {
            steps {
                withCredentials([
                    sshUserPrivateKey(
                        credentialsId: 'AZURE_VM_SSH',
                        keyFileVariable: 'SSH_KEY',
                        usernameVariable: 'SSH_USER',
                        passphraseVariable: 'SSH_PASSPHRASE'
                    )
                ]) {
                    sh '''
                        set -eu

                        echo "Preparing SSH authentication..."

                        command -v ssh-agent
                        command -v ssh-add
                        command -v ssh
                        command -v scp

                        ASKPASS_FILE=$(mktemp)

                        cat > "$ASKPASS_FILE" <<'EOF'
#!/bin/sh
printf '%s\\n' "$SSH_PASSPHRASE"
EOF

                        chmod 700 "$ASKPASS_FILE"

                        export SSH_ASKPASS="$ASKPASS_FILE"
                        export SSH_ASKPASS_REQUIRE=force
                        export DISPLAY=:0

                        eval "$(ssh-agent -s)"

                        cleanup() {
                            ssh-agent -k >/dev/null 2>&1 || true
                            rm -f "$ASKPASS_FILE"
                        }

                        trap cleanup EXIT

                        echo "Loading SSH private key..."

                        ssh-add "$SSH_KEY" </dev/null

                        SSH_OPTIONS="-o BatchMode=yes -o StrictHostKeyChecking=yes -o ConnectTimeout=20"

                        echo "Copying deploy.sh to Azure VM..."

                        scp $SSH_OPTIONS \
                            deploy.sh \
                            "$SSH_USER@$VM_IP:/tmp/deploy-$BUILD_NUMBER.sh"

                        echo "Installing deployment script..."

                        ssh $SSH_OPTIONS \
                            "$SSH_USER@$VM_IP" \
                            "mkdir -p ~/video-portal &&
                             install -m 700 /tmp/deploy-$BUILD_NUMBER.sh ~/video-portal/deploy.sh &&
                             rm -f /tmp/deploy-$BUILD_NUMBER.sh"

                        echo "Executing deployment script..."

                        ssh $SSH_OPTIONS \
                            "$SSH_USER@$VM_IP" \
                            "bash ~/video-portal/deploy.sh $BUILD_NUMBER"

                        echo "Application deployment completed!"
                    '''
                }
            }
        }


        stage('Authorize New SSH Key') {
            steps {
                withCredentials([
                    sshUserPrivateKey(
                        credentialsId: 'AZURE_VM_SSH',
                        keyFileVariable: 'SSH_KEY',
                        usernameVariable: 'SSH_USER',
                        passphraseVariable: 'SSH_PASSPHRASE'
                    )
                ]) {
                    sh '''
                        set -eu

                        echo "Preparing SSH authentication..."

                        ASKPASS_FILE=$(mktemp)
                        cat > "$ASKPASS_FILE" <<'EOF'
#!/bin/sh
printf '%s\\n' "$SSH_PASSPHRASE"
EOF
                        chmod 700 "$ASKPASS_FILE"

                        export SSH_ASKPASS="$ASKPASS_FILE"
                        export SSH_ASKPASS_REQUIRE=force
                        export DISPLAY=:0

                        eval "$(ssh-agent -s)"
                        cleanup() {
                            ssh-agent -k >/dev/null 2>&1 || true
                            rm -f "$ASKPASS_FILE"
                        }
                        trap cleanup EXIT

                        ssh-add "$SSH_KEY" </dev/null

                        SSH_OPTIONS="-o BatchMode=yes -o StrictHostKeyChecking=yes -o ConnectTimeout=20"
                        PUBLIC_KEY='ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIDDJkj4hHYsBFwPMY89yhudoSyxn5D5ZwHZoiOVRRWcT azureuser-video-portal'

                        echo "Adding the new public key to Azure VM..."
                        printf '%s\\n' "$PUBLIC_KEY" |
                            ssh $SSH_OPTIONS "$SSH_USER@$VM_IP" '
                                set -eu
                                umask 077
                                mkdir -p "$HOME/.ssh"
                                touch "$HOME/.ssh/authorized_keys"
                                IFS= read -r key
                                if ! grep -qxF "$key" "$HOME/.ssh/authorized_keys"; then
                                    printf "%s\\n" "$key" >> "$HOME/.ssh/authorized_keys"
                                fi
                                chmod 700 "$HOME/.ssh"
                                chmod 600 "$HOME/.ssh/authorized_keys"
                            '

                        echo "New SSH public key authorized successfully."
                    '''
                }
            }
        }

        stage('Health Check') {
            steps {
                withCredentials([
                    sshUserPrivateKey(
                        credentialsId: 'AZURE_VM_SSH',
                        keyFileVariable: 'SSH_KEY',
                        usernameVariable: 'SSH_USER',
                        passphraseVariable: 'SSH_PASSPHRASE'
                    )
                ]) {
                    sh '''
                        set -eu

                        echo "Preparing SSH authentication..."

                        ASKPASS_FILE=$(mktemp)

                        cat > "$ASKPASS_FILE" <<'EOF'
#!/bin/sh
printf '%s\\n' "$SSH_PASSPHRASE"
EOF

                        chmod 700 "$ASKPASS_FILE"

                        export SSH_ASKPASS="$ASKPASS_FILE"
                        export SSH_ASKPASS_REQUIRE=force
                        export DISPLAY=:0

                        eval "$(ssh-agent -s)"

                        cleanup() {
                            ssh-agent -k >/dev/null 2>&1 || true
                            rm -f "$ASKPASS_FILE"
                        }

                        trap cleanup EXIT

                        ssh-add "$SSH_KEY" </dev/null

                        SSH_OPTIONS="-o BatchMode=yes -o StrictHostKeyChecking=yes -o ConnectTimeout=20"

                        echo "Checking API and MongoDB connection..."

                        ssh $SSH_OPTIONS "$SSH_USER@$VM_IP" 'bash -s' <<'REMOTE'
set -eu

cd ~/video-portal

echo "Checking API and MongoDB connection..."

sudo docker compose exec -T api node -e '
fetch("http://127.0.0.1:4000/health")
    .then(async (r) => {
        const body = await r.json();
        console.log(body);

        if (!r.ok || body.status !== "ok") {
            process.exit(1);
        }
    })
    .catch((err) => {
        console.error(err);
        process.exit(1);
    });
'

echo "API health check passed!"

curl --fail --silent --show-error http://localhost/ >/dev/null

echo "Frontend health check passed!"
REMOTE

                        echo "Checking public website..."

                        curl \
                            --fail \
                            --silent \
                            --show-error \
                            --retry 5 \
                            --retry-delay 5 \
                            --max-time 15 \
                            "http://$VM_IP/" \
                            > /dev/null

                        echo "All health checks passed!"
                        echo "Website: http://$VM_IP"
                        echo "Deployed version: $BUILD_NUMBER"
                    '''
                }
            }
        }
    }

    post {
        always {
            sh 'docker logout || true'
            sh 'rm -f terraform/deployment.tfplan'
        }

        success {
            echo 'CI/CD pipeline completed successfully!'
            echo "Application URL: http://${VM_IP}"
            echo "Deployed build: ${BUILD_NUMBER}"
        }

        failure {
            echo 'CI/CD pipeline failed. Check the console output.'
        }
    }
}
