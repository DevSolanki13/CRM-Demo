await import('../server.js');

const { createAutomationWorker } = await import('../services/automationWorker.js');
const automationWorker = createAutomationWorker({
  logger: { log: () => {}, error: console.error },
});
automationWorker.start();
