This project is an image processing system, it allows users to upload
images, process them asynchronously, and download the results.

Architecture:
 - Frontend (Next.js)
    - user interaction(upload image, download image, track job status and progress)
 - Backend (Node.js, Typescript)
    - Accepts the uploaded image
    - Creates a job record
    - Communicates with redis and postgreSQL
    - Returns processed images
 - PostgreSQL
     - Stores metadata for jobs (job id, status, retry count, input key, output key)
 - Redis/BullMQ
    - Used to manage job queue for asynchronous processing
 - Worker Component
    - Receives queue jobs
    - Uses Sharp to process images
    - Updates job status with API
 - Local Storage
    - Stores uploaded and processed images in separate folder

File Structure:
 root/
    frontend/      Next.js application
    api/           API server
    worker/        Background worker
    infra/         Docker configuration for Redis and Postgres

System Flow:
 1. User uploads an image
 2. API:
    - Stores uploaded file
    - Creates job record in postgres
    - Enqueues job in Redis
 3. Worker:
    - Pulls job from queue
    - Retrieves job metadata
    - Processes the image
    - Sends output to storage
    - Updates job status
 4. Frontend:
    - Returns job status
    - Allows user to download new image

Getting Started:
 1. Install Dependencies
    cd ./frontend  ->  npm install
    cd ../api      ->  npm install
    cd ../worker   ->  npm install
 2. Start Redis and PostgreSQL
    cd ../infra    ->  docker-compose up -d
 3. Configure Environment Variables
    Create the necessary .env file to configure your
    postgres username, password and database, redis host and port,
    and local storage roots
 4. Run Services
    cd ../api      ->  npm run dev
    cd ../worker   ->  npm run dev
    cd ../frontend ->  npm run dev

Future Improvements:
 - Replace local storage with S3
 - Add authentication and user accounts
 - Add image watermark removal
 - Containerize full application with docker