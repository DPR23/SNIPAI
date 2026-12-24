import { toast } from 'sonner';

export async function copyText(text, message = 'Copied') {
  try {
    await navigator.clipboard.writeText(text);
    toast.success(message);
  } catch {
    toast.error('Your browser blocked copying. Select the text and copy it yourself.');
  }
}
