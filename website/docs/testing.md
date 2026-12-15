---
title: "Testing"
sidebar_label: "Testing"
sidebar_position: 16
description: "Testing a screen built with React Native Chat: the exported TEST_ID constants, and how to trigger the onLayout event that sets the chat container height."
keywords: ["react native chat testing"]
---

<details>
<summary><strong>Triggering layout events in tests</strong></summary>

`TEST_ID` is exported as constants that can be used in your testing library of choice.

React Native Chat uses `onLayout` to determine the height of the chat container. To trigger `onLayout` during your tests:

```typescript
const WIDTH = 200
const HEIGHT = 2000

const loadingWrapper = getByTestId(TEST_ID.LOADING_WRAPPER)
fireEvent(loadingWrapper, 'layout', {
  nativeEvent: {
    layout: {
      width: WIDTH,
      height: HEIGHT,
    },
  },
})
```

</details>
