import { describe, expect, it } from 'vitest'

import type { DrawnQuiz } from '../api/schemas'
import { clearQuiz, clearQuizFrom, loadQuiz, saveQuizProgress, startQuiz } from './quizSlot'

const quiz = (chapterId: string, ids: string[]): DrawnQuiz => ({
  scope: 'chapter',
  chapterId,
  chapterTitle: `Chapter ${chapterId}`,
  questions: ids.map((id, position) => ({
    id,
    position,
    type: 'true_false',
    prompt: `Question ${id}?`,
    options: ['True', 'False'],
  })),
})

describe('quiz slot', () => {
  it('holds the drawn quiz with answers and position across a reload', () => {
    startQuiz(quiz('c1', ['q1', 'q2', 'q3']), 'u1')
    saveQuizProgress({
      index: 2,
      responses: new Map([
        ['q1', [0]],
        ['q3', [1]],
      ]),
    })

    const got = loadQuiz('u1')
    expect(got?.quiz).toEqual(quiz('c1', ['q1', 'q2', 'q3']))
    expect(got?.index).toBe(2)
    expect(Object.fromEntries(got?.responses ?? [])).toEqual({ q1: [0], q3: [1] })
  })

  it('starting a second quiz leaves no answers or position from the first', () => {
    startQuiz(quiz('c1', ['q1', 'q2']), 'u1')
    saveQuizProgress({ index: 1, responses: new Map([['q1', [0]]]) })

    // The second draw shares a question with the first.
    startQuiz(quiz('c2', ['q1', 'q9']), 'u1')

    const got = loadQuiz('u1')
    expect(got?.quiz).toMatchObject({ chapterId: 'c2' })
    expect(got?.index).toBe(0)
    expect(got?.responses.size).toBe(0)
  })

  it('is empty after clearing, before any quiz, and when the slot is corrupt', () => {
    expect(loadQuiz('u1')).toBeNull()
    startQuiz(quiz('c1', ['q1']), 'u1')
    clearQuiz()
    expect(loadQuiz('u1')).toBeNull()

    window.sessionStorage.setItem('quizette:quiz', '{"quiz":')
    expect(loadQuiz('u1')).toBeNull()
  })

  // Regression: after a session expired mid-quiz, the next person to sign in on the tab
  // was shown the previous user's questions.
  it('discards a quiz another user started, and keeps it for its owner', () => {
    startQuiz(quiz('c1', ['q1']), 'u1')
    expect(loadQuiz('u1')).not.toBeNull()
    expect(loadQuiz('u2')).toBeNull()
    expect(loadQuiz('u1')).toBeNull()
  })

  it('ignores a slot saved before quizzes had an owner', () => {
    window.sessionStorage.setItem(
      'quizette:quiz',
      JSON.stringify({ quiz: quiz('c1', ['q1']), index: 0, responses: {} }),
    )
    expect(loadQuiz('u1')).toBeNull()
  })

  it('drops answers to questions not in the quiz and clamps the position', () => {
    startQuiz(quiz('c1', ['q1', 'q2']), 'u1')
    saveQuizProgress({
      index: 9,
      responses: new Map([
        ['q1', [1]],
        ['gone', [0]],
      ]),
    })
    const got = loadQuiz('u1')
    expect(got?.index).toBe(1)
    expect([...(got?.responses.keys() ?? [])]).toEqual(['q1'])
  })

  it('deleting a chapter clears a quiz drawn from it and leaves an unrelated quiz alone', () => {
    startQuiz(quiz('c1', ['q1', 'q2']), 'u1')
    saveQuizProgress({ index: 1, responses: new Map([['q1', [0]]]) })

    clearQuizFrom(['c2'])
    expect(loadQuiz('u1')?.responses.get('q1')).toEqual([0])

    clearQuizFrom(['c3', 'c1'])
    expect(loadQuiz('u1')).toBeNull()
  })

  // Regression: a topic quiz has no chapterId of its own, so deleting one of its chapters
  // left a quiz in the slot that could no longer be submitted.
  it('deleting a chapter clears a whole-topic quiz that drew from it', () => {
    const fromChapters = (ids: Record<string, string>): DrawnQuiz => ({
      scope: 'topic',
      topicId: 't1',
      topicName: 'Biology',
      questions: Object.entries(ids).map(([id, chapterId], position) => ({
        id,
        position,
        type: 'true_false',
        prompt: `Question ${id}?`,
        options: ['True', 'False'],
        chapterId,
      })),
    })
    startQuiz(fromChapters({ q1: 'c1', q2: 'c2' }), 'u1')

    clearQuizFrom(['c3'])
    expect(loadQuiz('u1')).not.toBeNull()

    clearQuizFrom(['c2'])
    expect(loadQuiz('u1')).toBeNull()
  })
})
