import { createContext, useCallback, useEffect, useMemo, useReducer, useRef } from 'react'
import * as taskService from '../services/taskService'
import { toApiError } from '../api/errors'

const ACTION = Object.freeze({
  LOAD_START: 'LOAD_START',
  LOAD_SUCCESS: 'LOAD_SUCCESS',
  LOAD_FAILURE: 'LOAD_FAILURE',
  ADD_SUCCESS: 'ADD_SUCCESS',
  UPDATE_SUCCESS: 'UPDATE_SUCCESS',
  DELETE_SUCCESS: 'DELETE_SUCCESS',
  CLEAR_COMPLETED_SUCCESS: 'CLEAR_COMPLETED_SUCCESS',
})

const initialState = {
  tasks: [],
  isLoading: false,
  error: null,
}

/**
 * Pure reducer — every branch returns a brand-new state object.
 *
 * @param {typeof initialState} state
 * @param {{ type: string, payload?: unknown }} action
 * @returns {typeof initialState}
 */
function taskReducer(state, action) {
  switch (action.type) {
    case ACTION.LOAD_START:
      return { ...state, isLoading: true }

    case ACTION.LOAD_SUCCESS:
      return { tasks: action.payload, isLoading: false, error: null }

    case ACTION.LOAD_FAILURE:
      return { ...state, isLoading: false, error: action.payload }

    case ACTION.ADD_SUCCESS:
      return { ...state, tasks: [...state.tasks, action.payload] }

    case ACTION.UPDATE_SUCCESS:
      return {
        ...state,
        tasks: state.tasks.map((task) =>
          task.id === action.payload.id ? { ...action.payload } : task,
        ),
      }

    case ACTION.DELETE_SUCCESS:
      return {
        ...state,
        tasks: state.tasks.filter((task) => task.id !== action.payload),
      }

    case ACTION.CLEAR_COMPLETED_SUCCESS:
      return {
        ...state,
        tasks: state.tasks.filter((task) => !task.completed),
      }

    default:
      return state
  }
}

// eslint-disable-next-line react-refresh/only-export-components
export const TaskContext = createContext(null)

/**
 * Provides task state and CRUD operations to the component tree.
 * Accepts no props other than `children`.
 */
export function TaskProvider({ children }) {
  const [state, dispatch] = useReducer(taskReducer, initialState)

  /** Guards concurrent loadTasks calls without re-creating the callback. */
  const loadingRef = useRef(false)

  /** Always-fresh snapshot so async callbacks can read latest state. */
  const stateRef = useRef(state)
  useEffect(() => {
    stateRef.current = state
  }, [state])

  const loadTasks = useCallback(async () => {
    if (loadingRef.current) return
    loadingRef.current = true
    dispatch({ type: ACTION.LOAD_START })
    try {
      const tasks = await taskService.getTasks()
      dispatch({ type: ACTION.LOAD_SUCCESS, payload: tasks })
    } catch (raw) {
      dispatch({ type: ACTION.LOAD_FAILURE, payload: toApiError(raw).message })
    } finally {
      loadingRef.current = false
    }
  }, [])

  const addTask = useCallback(async (title) => {
    const task = await taskService.createTask(title)
    dispatch({ type: ACTION.ADD_SUCCESS, payload: task })
    return task
  }, [])

  const updateTask = useCallback(async (id, updates) => {
    const task = await taskService.updateTask(id, updates)
    dispatch({ type: ACTION.UPDATE_SUCCESS, payload: task })
    return task
  }, [])

  const deleteTask = useCallback(async (id) => {
    await taskService.deleteTask(id)
    dispatch({ type: ACTION.DELETE_SUCCESS, payload: id })
  }, [])

  const clearCompleted = useCallback(async () => {
    const completedTasks = stateRef.current.tasks.filter((t) => t.completed)
    for (const task of completedTasks) {
      await taskService.deleteTask(task.id)
    }
    dispatch({ type: ACTION.CLEAR_COMPLETED_SUCCESS })
  }, [])

  const value = useMemo(
    () => ({
      tasks: state.tasks,
      isLoading: state.isLoading,
      error: state.error,
      loadTasks,
      addTask,
      updateTask,
      deleteTask,
      clearCompleted,
    }),
    [state, loadTasks, addTask, updateTask, deleteTask, clearCompleted],
  )

  return <TaskContext.Provider value={value}>{children}</TaskContext.Provider>
}
