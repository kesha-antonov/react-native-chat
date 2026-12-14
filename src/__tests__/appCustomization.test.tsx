import React from 'react'
import { Text } from 'react-native'
import { fireEvent, render as plainRender, renderHook } from '@testing-library/react-native'

import { ChatList, ChatListCell, ChatListItem, IMessage, Time, VideoTransferOverlay, defaultLabels, getChatPreview } from '..'
import { createMediaPlaybackController } from '../components/mediaPlayback'
import { MediaTransferContext, createMediaTransferController } from '../components/mediaTransfer'
import { useReportTake } from '../InputToolbar/useReportTake'
import { render } from './renderWithGestureRoot'

const ME = { _id: 'me', name: 'Alex Morgan' }
const message = (fields: Partial<IMessage>): IMessage => ({ _id: 1, text: 'Hi', createdAt: new Date(2026, 0, 15, 10, 5), user: { _id: 'anna' }, ...fields })

describe('group chat previews (#58)', () => {
  const group = (user: IMessage['user']): ChatListItem => ({ id: 'g', title: 'Team', kind: 'group', lastMessage: message({ user }) })

  it('leaves out the prefix of a sender without a name', () => {
    expect(getChatPreview(group({ _id: 'x' }), defaultLabels, ME).prefix).toBeUndefined()
    expect(getChatPreview(group({ _id: 'x', name: '   ' }), defaultLabels, ME).prefix).toBeUndefined()
  })

  it('takes the first name past extra spaces', () => {
    expect(getChatPreview(group({ _id: 'x', name: '  Anna   Petrova' }), defaultLabels, ME).prefix).toBe('Anna: ')
  })
})

describe('recording take reports (#59)', () => {
  it('reports a take once each way, whatever callback the app passes meanwhile', async () => {
    const first = jest.fn()
    const second = jest.fn()
    const { rerender, unmount } = await renderHook(
      ({ isOn, callback }: { isOn: boolean, callback: (inProgress: boolean) => void }) => useReportTake(isOn, callback),
      { initialProps: { isOn: false, callback: first } }
    )
    expect(first).not.toHaveBeenCalled()

    await rerender({ isOn: true, callback: first })
    expect(first).toHaveBeenCalledWith(true)
    await rerender({ isOn: true, callback: second })
    expect(second).not.toHaveBeenCalled()

    await unmount()
    expect(second).toHaveBeenCalledWith(false)
    expect(first).toHaveBeenCalledTimes(1)
  })
})

describe('chat list rows (#60)', () => {
  const CHATS: ChatListItem[] = [
    { id: 'anna', title: 'Anna Petrova', unreadCount: 2, lastMessage: message({ text: 'See you at 7!' }) },
    { id: 'max', title: 'Max Ivanov', lastMessage: message({ _id: 2, text: 'Hi there', user: { _id: 'max' } }) },
  ]

  it('wraps the preview and draws the unread counter through the cell', async () => {
    const { getByTestId, getByText } = await render(
      <ChatList
        chats={CHATS}
        user={ME}
        renderChat={props => (
          <ChatListCell
            {...props}
            renderPreview={content => <Text testID={`preview-${props.chat.id}`}>{content}</Text>}
            renderUnreadCount={count => <Text>{`${count} new`}</Text>}
          />
        )}
      />
    )

    expect(getByTestId('preview-anna')).toBeTruthy()
    expect(getByText('See you at 7!')).toBeTruthy()
    expect(getByText('2 new')).toBeTruthy()
  })

  it('reports the selection mode on a change only, not on mount or a new callback', async () => {
    const onSelectionModeChange = jest.fn()
    const utils = await render(<ChatList chats={CHATS} user={ME} onSelectionModeChange={onSelectionModeChange} />)
    expect(onSelectionModeChange).not.toHaveBeenCalled()

    await fireEvent(utils.getByLabelText('Anna Petrova'), 'longPress')
    expect(onSelectionModeChange).toHaveBeenLastCalledWith(true)
    await fireEvent(utils.getByLabelText('Max Ivanov'), 'longPress')
    expect(onSelectionModeChange).toHaveBeenCalledTimes(1)

    const next = jest.fn()
    await utils.rerender(<ChatList chats={CHATS} user={ME} onSelectionModeChange={next} />)
    expect(next).not.toHaveBeenCalled()
  })
})

describe('time labels (#62)', () => {
  it('formats the time through formatTimeLabel', async () => {
    const formatTimeLabel = jest.fn((_message: IMessage, label: string) => `at ${label}`)
    const { getByText } = await plainRender(<Time currentMessage={message({})} timeFormat='HH:mm' formatTimeLabel={formatTimeLabel} />)

    expect(getByText('at 10:05')).toBeTruthy()
    expect(formatTimeLabel).toHaveBeenCalledWith(expect.objectContaining({ _id: 1 }), '10:05')
  })
})

describe('a video\'s transfer ring with content of its own (#63)', () => {
  it('draws renderProgress in the ring in place of the size pill', async () => {
    const uploading = message({ text: '', video: 'file:///a.mp4', transfer: { type: 'upload', progress: 0.4, totalBytes: 1000000 } })
    const { getByText, queryByText } = await render(
      <MediaTransferContext.Provider value={createMediaTransferController({ onCancel: jest.fn() })}>
        <VideoTransferOverlay message={uploading} renderProgress={fraction => <Text>{`${Math.round(fraction * 100)}%`}</Text>} />
      </MediaTransferContext.Provider>
    )

    expect(getByText('40%')).toBeTruthy()
    expect(queryByText(/MB/)).toBeNull()
  })
})

describe('viewable rows (#65)', () => {
  it('tracks rows by key and notifies only when the rows on screen change', () => {
    const controller = createMediaPlaybackController()
    const listener = jest.fn()
    controller.subscribeViewable(listener)
    expect(controller.isMessageRowViewable('temp-1')).toBeUndefined()

    controller.setViewableMessages([1, 2], ['temp-1', '2'])
    expect(listener).toHaveBeenCalledTimes(1)
    expect(controller.isMessageRowViewable('temp-1')).toBe(true)
    expect(controller.isMessageRowViewable('3')).toBe(false)

    controller.setViewableMessages([1, 2], ['temp-1', '2'])
    expect(listener).toHaveBeenCalledTimes(1)

    // The server gave the message its id: the same row, a new id.
    controller.setViewableMessages([100, 2], ['temp-1', '2'])
    expect(listener).toHaveBeenCalledTimes(2)
    expect(controller.isMessageViewable(100)).toBe(true)
    expect(controller.isMessageRowViewable('temp-1')).toBe(true)
  })
})
