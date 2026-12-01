import { getExpoFileSystem } from '../optional'

/**
 * Gets rid of a recording that will not be sent (cancelled, too short, replaced by its trimmed
 * copy): through the app's `onDiscardRecording` when there is one, otherwise by deleting the file
 * with `expo-file-system` when it is installed. Best-effort, it never rejects.
 */
export async function discardRecording (uri: string, discard?: (uri: string) => void | Promise<void>) {
  await Promise.resolve().then(async () => {
    if (discard) {
      await discard(uri)
    } else if (uri.startsWith('blob:')) {
      URL.revokeObjectURL(uri)
    } else {
      const File = getExpoFileSystem()?.File
      if (File && uri.startsWith('file://'))
        new File(uri).delete()
    }
  }).catch(() => {})
}
