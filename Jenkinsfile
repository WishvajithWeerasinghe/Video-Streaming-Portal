pipeline {
    agent { label 'rootless-docker' }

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
                    sh 'echo $DOCKER_PASS | docker login -u $DOCKER_USER --password-stdin'
                    sh 'docker push $CLIENT_IMAGE:$BUILD_NUMBER'
                    sh 'docker push $CLIENT_IMAGE:latest'
                    sh 'docker push $SERVER_IMAGE:$BUILD_NUMBER'
                    sh 'docker push $SERVER_IMAGE:latest'
                }
            }
        }
    }

    post {
        always {
            sh 'docker logout'
        }
    }
}