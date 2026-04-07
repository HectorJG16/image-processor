import { Queue } from 'bullmq';
import { config } from './config';

const queueName = process.env.QUEUE_NAME ?? 'image-jobs';

export const jobsQueue = new Queue(queueName, {
    connection: { 
        host: config.redisHost, 
        port: config.redisPort 
    },
});