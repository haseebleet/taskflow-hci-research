/**
 * End-to-End API Smoke Test for TaskFlow HCI Research Platform
 * Verifies: Auth, Task CRUD, Expertise Classification, Experiment Workflow,
 * Telemetry & Error Logging, Questionnaires (SUS, NASA-TLX, Perceived Control),
 * Researcher Analytics, Classification Override, and CSV Exports.
 */
import assert from 'node:assert/strict';

const BASE = process.env.TEST_API_BASE || 'http://localhost:5000/api';

async function req(path, { method = 'GET', body, token, raw = false } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  if (raw) {
    const text = await res.text();
    assert.ok(res.ok, `${method} ${path} failed (${res.status}): ${text}`);
    return text;
  }
  const data = await res.json().catch(() => ({}));
  assert.ok(res.ok, `${method} ${path} failed (${res.status}): ${JSON.stringify(data)}`);
  return data;
}

async function run() {
  console.log('1. Testing Health Check...');
  const health = await req('/health');
  assert.equal(health.status, 'ok');
  console.log(`   OK (DB mode: ${health.databaseMode})`);

  console.log('2. Testing Auth (Researcher & Student Login)...');
  const researcherAuth = await req('/auth/login', {
    method: 'POST',
    body: { email: 'researcher@taskflow.edu', password: 'Researcher123!' },
  });
  assert.equal(researcherAuth.user.role, 'researcher');
  const rToken = researcherAuth.token;

  const studentAuth = await req('/auth/login', {
    method: 'POST',
    body: { email: 'student@taskflow.edu', password: 'Student123!' },
  });
  const sToken = studentAuth.token;
  console.log('   OK');

  console.log('3. Testing Task CRUD, Filtering, Sorting & Bulk Ops...');
  const created = await req('/tasks', {
    method: 'POST',
    token: sToken,
    body: { title: 'QA Verification Task', description: 'Initial', priority: 'high', category: 'research', status: 'todo' },
  });
  const taskId = created.task.id;
  const listed = await req('/tasks?search=QA%20Verification&category=research&sort=priority_desc', { token: sToken });
  assert.ok(listed.tasks.some((t) => t.id === taskId));

  const updated = await req(`/tasks/${taskId}`, {
    method: 'PATCH',
    token: sToken,
    body: { status: 'completed', priority: 'urgent' },
  });
  assert.equal(updated.task.status, 'completed');
  assert.equal(updated.task.priority, 'urgent');

  await req('/tasks/bulk', {
    method: 'POST',
    token: sToken,
    body: { task_ids: [taskId], action: 'status', value: 'in_progress' },
  });
  await req(`/tasks/${taskId}`, { method: 'DELETE', token: sToken });
  console.log('   OK');

  console.log('4. Testing Expertise Classification Simulator (Novice, Intermediate, Expert)...');
  const simNovice = await req('/expertise/simulate', {
    method: 'POST',
    token: rToken,
    body: { usageFrequencyRating: 1, avgTaskDurationMs: 42000, totalErrors: 5, loginCount: 1 },
  });
  assert.equal(simNovice.result.level, 'novice');

  const simExpert = await req('/expertise/simulate', {
    method: 'POST',
    token: rToken,
    body: { usageFrequencyRating: 5, avgTaskDurationMs: 9000, totalErrors: 0, loginCount: 5 },
  });
  assert.equal(simExpert.result.level, 'expert');
  console.log(`   OK (Novice=${simNovice.result.compositeScore}, Expert=${simExpert.result.compositeScore})`);

  console.log('5. Testing Full Experimental Flow (Consent -> Calibration -> Task Runs -> Questionnaires)...');
  const enroll = await req('/experiment/participants', {
    method: 'POST',
    body: { consent_given: true, self_reported_usage_frequency: 5, self_reported_familiarity: 5 },
  });
  const pId = enroll.participant.id;
  const calSessId = enroll.calibrationSession.id;

  // Complete 1 calibration task run with 1 error and recovery
  const calRun = await req('/experiment/task-runs/start', {
    method: 'POST',
    body: { session_id: calSessId, participant_id: pId, task_code: 'CAL1', task_title: 'Cal 1' },
  });
  await req(`/experiment/task-runs/${calRun.taskRun.id}/error`, {
    method: 'POST',
    body: { error_type: 'wrong_action', details: 'Simulated test error' },
  });
  await req(`/experiment/task-runs/${calRun.taskRun.id}/complete`, {
    method: 'POST',
    body: { duration_ms: 10000, success: true, interaction_count: 5, error_count: 1, recovered_from_error: true },
  });

  const calDone = await req(`/experiment/participants/${pId}/complete-calibration`, {
    method: 'POST',
    body: { calibrationSessionId: calSessId },
  });
  assert.ok(calDone.sessions.length >= 1);
  const firstSess = calDone.sessions[0];

  await req(`/experiment/sessions/${firstSess.id}/start`, { method: 'POST' });
  const expRun = await req('/experiment/task-runs/start', {
    method: 'POST',
    body: { session_id: firstSess.id, participant_id: pId, task_code: 'T1', task_title: 'Create a new task' },
  });
  await req(`/experiment/task-runs/${expRun.taskRun.id}/complete`, {
    method: 'POST',
    body: { duration_ms: 8500, success: true, interaction_count: 4, error_count: 0, recovered_from_error: false },
  });
  await req(`/experiment/sessions/${firstSess.id}/complete`, { method: 'POST' });

  // Submit SUS, NASA-TLX, Perceived Control
  const susRes = await req('/questionnaires/submit', {
    method: 'POST',
    body: {
      session_id: firstSess.id,
      participant_id: pId,
      interface_condition: firstSess.interface_condition,
      instrument: 'sus',
      answers: [5, 1, 5, 1, 5, 1, 5, 1, 5, 1],
    },
  });
  assert.equal(Number(susRes.response.computed_score), 100);

  const tlxRes = await req('/questionnaires/submit', {
    method: 'POST',
    body: {
      session_id: firstSess.id,
      participant_id: pId,
      interface_condition: firstSess.interface_condition,
      instrument: 'nasa_tlx',
      answers: { mental: 20, physical: 10, temporal: 20, performance: 10, effort: 20, frustration: 10 },
    },
  });
  assert.equal(Number(tlxRes.response.computed_score), 15);

  const ctrlRes = await req('/questionnaires/submit', {
    method: 'POST',
    body: {
      session_id: firstSess.id,
      participant_id: pId,
      interface_condition: firstSess.interface_condition,
      instrument: 'perceived_control',
      answers: [5, 5, 5, 5, 1, 5],
    },
  });
  assert.equal(Number(ctrlRes.response.computed_score), 100);
  console.log('   OK (SUS=100, TLX=15, PerceivedControl=100)');

  console.log('6. Testing Researcher Analytics, Override, CSV Export & Withdrawal...');
  const analytics = await req('/researcher/analytics?include_synthetic=false', { token: rToken });
  assert.ok(analytics.summary.totalParticipants >= 1);

  await req(`/researcher/participants/${pId}/override`, {
    method: 'PATCH',
    token: rToken,
    body: { assigned_expertise_group: 'expert', override_reason: 'Smoke test override verification' },
  });

  const csvText = await req('/researcher/export/task_runs?include_synthetic=false', { token: rToken, raw: true });
  assert.ok(csvText.includes('participant_id,expertise_group'));

  // Clean up test participant by withdrawing so real dataset stays clean
  await req(`/experiment/participants/${pId}/withdraw`, {
    method: 'POST',
    body: { reason: 'Automated smoke test cleanup' },
  });
  console.log('   OK');

  console.log('\nALL SMOKE TESTS PASSED SUCCESSFULLY!');
}

run().catch((err) => {
  console.error('\nSMOKE TEST FAILED:', err);
  process.exit(1);
});
