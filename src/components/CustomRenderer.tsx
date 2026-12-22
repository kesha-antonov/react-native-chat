import React from 'react'

import { renderComponentOrElement } from '../utils'

type Renderer<TProps extends Record<string, any>> = Parameters<typeof renderComponentOrElement<TProps>>[0]

interface CustomRendererProps<TProps extends Record<string, any>> {
  render: Renderer<TProps>
  props: TProps
}

/**
 * An app's custom renderer, called from a component of its own. A renderer may be a component with
 * hooks, and `renderComponentOrElement` calls it as a function, so its hooks run as its caller's:
 * here they have this component to themselves, whatever renders above it or skips a render. The
 * element type never changes, so an inline arrow, a new function on every render, keeps the state
 * under it.
 */
export function CustomRenderer<TProps extends Record<string, any>> ({ render, props }: CustomRendererProps<TProps>) {
  // Not compiled: the call must happen on every render. Cached on its inputs, it would be skipped
  // when the renderer's own state changes, and its hooks with it.
  'use no memo'
  return <>{renderComponentOrElement(render, props)}</>
}
