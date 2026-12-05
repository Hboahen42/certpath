// Runs before every component test (jest.config.js "components" project). React Testing Library
// unmounts rendered components after each test on its own, because Jest provides a global afterEach.
import { TextDecoder, TextEncoder } from 'node:util'
// Adds DOM matchers such as toBeInTheDocument() and toHaveAccessibleDescription() to Jest's expect.
import '@testing-library/jest-dom/jest-globals'

// jsdom has no TextEncoder/TextDecoder, but react-router-dom needs them as soon as it loads. Node's own
// implementations behave the same as the browser's.
if (!globalThis.TextEncoder) globalThis.TextEncoder = TextEncoder
if (!globalThis.TextDecoder) globalThis.TextDecoder = TextDecoder
