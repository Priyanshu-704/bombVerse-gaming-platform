import mongoose from 'mongoose';
import winston from 'winston';

const logger = winston.createLogger({
  level: 'info',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.json()
  ),
  transports: [
    new winston.transports.Console({
      format: winston.format.simple(),
    }),
  ],
});

export const connectDB = async (): Promise<void> => {
  const mongoURI = process.env.MONGODB_URI || 'mongodb://localhost:27017/bombverse';
  try {
    mongoose.set('strictQuery', true);
    await mongoose.connect(mongoURI);
    logger.info('MongoDB Connected successfully.');
  } catch (err: any) {
    logger.error(`MongoDB Connection Error: ${err.message}`);
    logger.warn('Make sure MongoDB is running. Server will continue but DB operations will fail.');
  }
};
