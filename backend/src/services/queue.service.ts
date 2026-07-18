// Background Queue Service (In-memory Fallback Task Queue)
class LocalBackgroundQueue {
  // Add a background job to the queue runner with optional delay limits
  public async addJob(jobName: string, data: any, delayMs: number = 0): Promise<void> {
    setTimeout(async () => {
      try {
        await this.processJob(jobName, data);
      } catch (err: any) {
        console.error(`Queue background task failed [${jobName}]:`, err.message);
      }
    }, delayMs);
  }

  // Process queue worker task triggers
  private async processJob(jobName: string, data: any): Promise<void> {
    console.log(`[Queue] Processing background job: ${jobName}`);
    switch (jobName) {
      case 'send_email':
        try {
          const { mailService } = require('./mail.service');
          await mailService.sendMailDirect(data.to, data.subject, data.text);
        } catch (e: any) {
          console.error(`Email dispatch job error: ${e.message}`);
        }
        break;

      case 'lobby_cleanup':
        // Cleanup expired game sessions and inactive game rooms
        break;

      case 'streak_validator':
        // Check login streaks logic updates
        break;

      default:
        break;
    }
  }
}

export const queueService = new LocalBackgroundQueue();
export default queueService;
