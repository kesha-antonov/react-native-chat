import React from 'react'
import Content from '@theme-original/DocItem/Content'
import ChatShowcaseSlot from '@site/src/components/ChatShowcase'

// Mounts the live chat showcase into the `.chat-showcase` placeholder on the
// introduction page. Pages without one are untouched.
export default function ContentWrapper (props) {
  return (
    <>
      <Content {...props} />
      <ChatShowcaseSlot />
    </>
  )
}
