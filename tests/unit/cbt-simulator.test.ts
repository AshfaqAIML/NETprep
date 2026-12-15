/**
 * CBT simulator tests (Prompt 17).
 *
 * Run: bun test tests/unit/cbt-simulator.test.ts
 *
 * Pins the pure simulator contract:
 *   - the system compatibility check decision table (pass/warn/fail
 *     thresholds, required vs advisory checks, pending probe state);
 *   - the simulator profile derivation — paper parts, pattern facts and
 *     time-and-marks facts for both families, negative-marking detection;
 *   - the fixed NETPrep disclaimer text (branding fidelity).
 */

import { describe, expect, test } from 'bun:test'
import { EXAM_PROFILES } from '../../src/lib/exam/profiles'
import {
  SIMULATOR_DISCLAIMER,
  hasNegativeMarking,
  simulatorPaperParts,
  simulatorPatternFacts,
  simulatorTimeAndMarksFacts,
  simulatorWelcome,
} from '../../src/lib/cbt/simulator'
import {
  CLOCK_SKEW_WARN_SEC,
  MINIMUM_VIEWPORT,
  RECOMMENDED_VIEWPORT,
  evaluateSystemChecks,
} from '../../src/lib/cbt/system-check'

function goodFacts() {
  return {
    viewportWidth: 1440,
    viewportHeight: 900,
    online: true,
    cookiesEnabled: true,
    storageWritable: true,
    clockSkewSec: 3,
    clockProbed: true,
    modernLayout: true,
  }
}

describe('system compatibility check', () => {
  test('a compliant workstation passes every check and may start', () => {
    const report = evaluateSystemChecks(goodFacts())
    expect(report.checks).toHaveLength(6)
    expect(report.checks.every((check) => check.status === 'pass')).toBe(true)
    expect(report.canStart).toBe(true)
    expect(report.pending).toBe(false)
  })

  test('a small-but-usable viewport warns without blocking', () => {
    const report = evaluateSystemChecks({
      ...goodFacts(),
      viewportWidth: RECOMMENDED_VIEWPORT.width - 100,
      viewportHeight: RECOMMENDED_VIEWPORT.height - 60,
    })
    const viewport = report.checks.find((check) => check.id === 'viewport')
    expect(viewport?.status).toBe('warn')
    expect(report.canStart).toBe(true)
  })

  test('an unusable viewport fails and blocks the start', () => {
    const report = evaluateSystemChecks({
      ...goodFacts(),
      viewportWidth: MINIMUM_VIEWPORT.width - 100,
      viewportHeight: MINIMUM_VIEWPORT.height - 80,
    })
    expect(report.checks.find((check) => check.id === 'viewport')?.status).toBe('fail')
    expect(report.canStart).toBe(false)
  })

  test('offline, blocked cookies and blocked storage are required failures', () => {
    const offline = evaluateSystemChecks({ ...goodFacts(), online: false })
    expect(offline.checks.find((check) => check.id === 'connectivity')?.required).toBe(true)
    expect(offline.canStart).toBe(false)

    const noCookies = evaluateSystemChecks({ ...goodFacts(), cookiesEnabled: false })
    expect(noCookies.checks.find((check) => check.id === 'cookies')?.status).toBe('fail')
    expect(noCookies.canStart).toBe(false)

    const noStorage = evaluateSystemChecks({ ...goodFacts(), storageWritable: false })
    expect(noStorage.checks.find((check) => check.id === 'storage')?.status).toBe('fail')
    expect(noStorage.canStart).toBe(false)
  })

  test('the clock check is advisory: pending, failed probes and skew only warn', () => {
    const probing = evaluateSystemChecks({ ...goodFacts(), clockProbed: false, clockSkewSec: null })
    expect(probing.pending).toBe(true)
    expect(probing.checks.find((check) => check.id === 'clock-sync')?.required).toBe(false)
    expect(probing.canStart).toBe(true)

    const probeFailed = evaluateSystemChecks({ ...goodFacts(), clockSkewSec: null })
    expect(probeFailed.checks.find((check) => check.id === 'clock-sync')?.status).toBe('warn')
    expect(probeFailed.canStart).toBe(true)

    const skewed = evaluateSystemChecks({
      ...goodFacts(),
      clockSkewSec: CLOCK_SKEW_WARN_SEC + 1,
    })
    expect(skewed.checks.find((check) => check.id === 'clock-sync')?.status).toBe('warn')
    expect(skewed.canStart).toBe(true)
  })

  test('a legacy layout engine warns but never blocks', () => {
    const report = evaluateSystemChecks({ ...goodFacts(), modernLayout: false })
    expect(report.checks.find((check) => check.id === 'browser')?.status).toBe('warn')
    expect(report.checks.find((check) => check.id === 'browser')?.required).toBe(false)
    expect(report.canStart).toBe(true)
  })
})

describe('simulator profile derivation', () => {
  const ugc = EXAM_PROFILES.find((profile) => profile.code === 'UGC-NET-DEC-2026')
  const gateCs = EXAM_PROFILES.find((profile) => profile.code === 'GATE-CS-2027')
  const gateDa = EXAM_PROFILES.find((profile) => profile.code === 'GATE-DA-2027')

  test('the three full-length engine profiles exist', () => {
    expect(ugc).toBeDefined()
    expect(gateCs).toBeDefined()
    expect(gateDa).toBeDefined()
  })

  test('UGC NET exposes Paper I and Paper II as the simulation parts', () => {
    expect(ugc).toBeDefined()
    if (!ugc) return
    const parts = simulatorPaperParts(ugc)
    expect(parts).toHaveLength(2)
    expect(parts[0]).toMatchObject({ code: 'P1', questionCount: 50, marks: 100 })
    expect(parts[1]).toMatchObject({ code: 'P2', questionCount: 100, marks: 200 })
  })

  test('GATE CS exposes General Aptitude plus the subject component', () => {
    expect(gateCs).toBeDefined()
    if (!gateCs) return
    const parts = simulatorPaperParts(gateCs)
    expect(parts.some((part) => part.code === 'GA' && part.questionCount === 10)).toBe(true)
    expect(parts.some((part) => part.questionCount === 55 && part.marks === 85)).toBe(true)
  })

  test('negative marking detection reads the marking scheme', () => {
    expect(ugc && hasNegativeMarking(ugc)).toBe(false)
    expect(gateCs && hasNegativeMarking(gateCs)).toBe(true)
    expect(gateDa && hasNegativeMarking(gateDa)).toBe(true)
  })

  test('pattern facts quote the frozen totals for both families', () => {
    expect(ugc).toBeDefined()
    if (ugc) {
      const facts = simulatorPatternFacts(ugc)
      const byLabel = new Map(facts.map((fact) => [fact.label, fact.value]))
      expect(byLabel.get('Total questions')).toBe('150')
      expect(byLabel.get('Total marks')).toBe('300')
      expect(byLabel.get('Negative marking')).toBe('No negative marking')
    }
    expect(gateCs).toBeDefined()
    if (gateCs) {
      const facts = simulatorPatternFacts(gateCs)
      const byLabel = new Map(facts.map((fact) => [fact.label, fact.value]))
      expect(byLabel.get('Total questions')).toBe('65')
      expect(byLabel.get('Negative marking')).toContain('1/3')
    }
  })

  test('time-and-marks facts disclose the 180-minute session and saving model', () => {
    expect(gateDa).toBeDefined()
    if (!gateDa) return
    const facts = simulatorTimeAndMarksFacts(gateDa)
    const byLabel = new Map(facts.map((fact) => [fact.label, fact.value]))
    expect(byLabel.get('Session length')).toContain('180 minutes')
    expect((byLabel.get('Clock') ?? '').toLowerCase()).toContain('server-controlled')
    expect(byLabel.get('Answer saving')).toContain('saved server-side')
  })
})

describe('simulator branding', () => {
  test('the welcome greets the candidate and carries the fixed disclaimer', () => {
    const welcome = simulatorWelcome('Priya')
    expect(welcome.title).toBe('NETPrep CBT Simulator')
    expect(welcome.intro.some((line) => line.includes('Priya'))).toBe(true)
    expect(welcome.disclaimer).toHaveLength(3)
    expect(welcome.disclaimer.join('\n')).toBe(SIMULATOR_DISCLAIMER.join('\n'))
  })

  test('the disclaimer disclaims official status under NETPrep branding', () => {
    const text = SIMULATOR_DISCLAIMER.join(' ')
    expect(text).toContain('NETPrep')
    expect(text).toContain('not an official NTA or GATE examination system')
    expect(text).toContain('publicly documented official patterns')
    const officialMentions = text.match(/official NTA/gi)?.length ?? 0
    const negatedMentions = text.match(/not an official NTA/gi)?.length ?? 0
    expect(officialMentions === 0 || officialMentions === negatedMentions).toBe(true)
  })
})
