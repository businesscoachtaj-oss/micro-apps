// The app. Which one is set at build time (see metro.config.js: '@current').
import Main from '@current'
import { NavRoot } from '../src/kit'

export default function Index() {
  return <NavRoot><Main /></NavRoot>
}
