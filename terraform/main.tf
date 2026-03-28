# QueryCraft AWS SaaS Infrastructure (Terraform)

provider "aws" {
  region = "us-east-1"
}

# 1. VPC & Networking
resource "aws_vpc" "main" {
  cidr_block = "10.0.0.0/16"
  enable_dns_hostnames = true
  tags = { Name = "querycraft-vpc" }
}

# 2. ECR Repositories (Container Images)
resource "aws_ecr_repository" "backend" {
  name = "querycraft-backend"
  force_delete = true
}

resource "aws_ecr_repository" "frontend" {
  name = "querycraft-frontend"
  force_delete = true
}

# 3. Database (RDS PostgreSQL)
resource "aws_db_instance" "postgres" {
  allocated_storage       = 20
  engine                  = "postgres"
  engine_version          = "16.1"
  instance_class          = "db.t3.micro"
  db_name                 = "querycraft"
  username                = "postgres"
  password                = var.db_password
  parameter_group_name    = "default.postgres16"
  skip_final_snapshot     = true
  publicly_accessible     = false
  vpc_security_group_ids  = [aws_security_group.db_sg.id]
}

# 4. ECS Fargate Cluster & ALB
resource "aws_ecs_cluster" "main" {
  name = "querycraft-cluster"
}

resource "aws_lb" "main" {
  name               = "querycraft-alb"
  internal           = false
  load_balancer_type = "application"
  security_groups    = [aws_security_group.alb_sg.id]
  subnets            = var.public_subnets
}

# 5. S3 Bucket (Data Ingestion)
resource "aws_s3_bucket" "uploads" {
  bucket = "querycraft-user-uploads-${var.environment}"
}

# 6. Security Groups
resource "aws_security_group" "db_sg" {
  name        = "querycraft-db-sg"
  vpc_id      = aws_vpc.main.id
  ingress {
    from_port   = 5432
    to_port     = 5432
    protocol    = "tcp"
    cidr_blocks = ["10.0.0.0/16"] 
  }
}

resource "aws_security_group" "alb_sg" {
  name        = "querycraft-alb-sg"
  vpc_id      = aws_vpc.main.id
  ingress {
    from_port   = 80
    to_port     = 80
    protocol    = "tcp"
    cidr_blocks = ["0.0.0.0/0"]
  }
}

# 7. ECS Task Definition
resource "aws_ecs_task_definition" "backend" {
  family                   = "querycraft-backend"
  network_mode             = "awsvpc"
  requires_compatibilities = ["FARGATE"]
  cpu                      = 256
  memory                   = 512
  execution_role_arn       = aws_iam_role.ecs_exec.arn
  task_role_arn            = aws_iam_role.ecs_task.arn

  container_definitions = jsonencode([{
    name  = "backend"
    image = "${aws_ecr_repository.backend.repository_url}:latest"
    portMappings = [{ containerPort = 5000, hostPort = 5000 }]
    secrets = [
      { name = "JWT_SECRET", valueFrom = aws_ssm_parameter.jwt_secret.arn }
    ]
    environment = [
      { name = "DATABASE_URL", value = "postgresql://postgres:${var.db_password}@${aws_db_instance.postgres.address}:5432/querycraft" },
      { name = "NODE_ENV", value = "production" }
    ]
    logConfiguration = {
      logDriver = "awslogs"
      options = {
        "awslogs-group"         = "/ecs/querycraft-backend"
        "awslogs-region"        = "us-east-1"
        "awslogs-stream-prefix" = "ecs"
      }
    }
  }])
}

# 8. IAM Roles & Policies
resource "aws_iam_role_policy_attachment" "ecs_exec_ssm" {
  role       = aws_iam_role.ecs_exec.name
  policy_arn = "arn:aws:iam::aws:policy/AmazonSSMReadOnlyAccess"
}

resource "aws_cloudwatch_log_group" "backend" {
  name = "/ecs/querycraft-backend"
  retention_in_days = 7
}

# 9. ECS Service (FARGATE SPOT - UP TO 70% CHEAPER)
resource "aws_ecs_service" "backend" {
  name            = "querycraft-backend-service"
  cluster         = aws_ecs_cluster.main.id
  task_definition = aws_ecs_task_definition.backend.arn
  desired_count   = 1
  
  capacity_provider_strategy {
    capacity_provider = "FARGATE_SPOT"
    weight            = 100
  }

  network_configuration {
    subnets          = var.public_subnets # Using public subnets to skip NAT Gateway costs
    assign_public_ip = true
    security_groups  = [aws_security_group.backend.id]
  }

  load_balancer {
    target_group_arn = aws_lb_target_group.backend.arn
    container_name   = "backend"
    container_port   = 5000
  }
}

resource "aws_lb_target_group" "backend" {
  name        = "querycraft-be-tg"
  port        = 5000
  protocol    = "HTTP"
  vpc_id      = aws_vpc.main.id
  target_type = "ip"
}

resource "aws_secretsmanager_secret" "jwt_secret" {
  name = "querycraft/jwt_secret"
  recovery_window_in_days = 0 # For testing/MVP efficiency
}

# 11. CloudFront (Global CDN for Frontend)
resource "aws_cloudfront_distribution" "frontend" {
  origin {
    domain_name = aws_s3_bucket.uploads.bucket_regional_domain_name
    origin_id   = "S3-QueryCraft"
  }

  enabled             = true
  is_ipv6_enabled     = true
  default_root_object = "index.html"

  default_cache_behavior {
    allowed_methods  = ["GET", "HEAD", "OPTIONS"]
    cached_methods   = ["GET", "HEAD"]
    target_origin_id = "S3-QueryCraft"

    forwarded_values {
      query_string = false
      cookies { forward = "none" }
    }

    viewer_protocol_policy = "redirect-to-https"
    min_ttl                = 0
    default_ttl            = 3600
    max_ttl                = 86400
  }

  restrictions {
    geo_restriction {
      restriction_type = "none"
    }
  }

  viewer_certificate {
    cloudfront_default_certificate = true
  }
}

# Variables
variable "db_password" { sensitive = true }
variable "jwt_secret" { sensitive = true }
variable "environment" { default = "production" }
variable "public_subnets" { type = list(string) }
variable "vpc_id" { type = string, default = "" }
