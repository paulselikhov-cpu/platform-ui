import {
  Component, input, output, signal, inject,
  HostListener, ElementRef, ViewChild,
  effect, OnInit, OnDestroy
} from '@angular/core';
import { EmojiPanel } from './panels/emoji-panel/emoji-panel';
import { IAttachment, InputPanelType } from '../../../models/messages/message-input/message-input-panel.interface';
import { IcqEmoji } from './emoji-data';
import { VoiceRecorderService } from './services/voice-recorder.service';
import { ChatWebSocketService } from '../../../services/backend-services/webSocket/chat-websocket.service';
import { IChatMessage } from '../../../models/messages/message.interface';


const MAX_FILE_SIZE = 100 * 1024 * 1024; // 100MB

@Component({
  selector: 'app-message-input',
  imports: [EmojiPanel],
  templateUrl: './message-input.html',
  styleUrl: './message-input.scss'
})
export class MessageInput implements OnInit, OnDestroy {
  private elRef = inject(ElementRef<HTMLElement>);
  private voiceRecorder = inject(VoiceRecorderService);
  private chatWebSocketService = inject(ChatWebSocketService);

  // inputs
  readonly roomName = input<string>('');
  readonly roomId = input<number>();
  readonly disabled = input<boolean>(false);
  readonly replyTo = input<IChatMessage | null>(null);

  // outputs
  readonly send = output<string>();
  readonly sendFile = output<File>();
  readonly sendVoice = output<Blob>();
  readonly cancelReply = output<void>();
  readonly scrollToBottomRequested = output<void>();

  // состояние
  readonly message = signal('');
  readonly activePanel = signal<InputPanelType>(null);
  readonly attachments = signal<IAttachment[]>([]);
  readonly fileError = signal('');

  // голосовая запись
  readonly voiceState = this.voiceRecorder.state;
  readonly voiceDuration = this.voiceRecorder.duration;
  readonly isSwipingToCancel = signal(false);
  private isRecordingActive = false;
  private touchStartX = 0;

  @ViewChild('fileInput') fileInput!: ElementRef<HTMLInputElement>;
  @ViewChild('textInput') textInput!: ElementRef<HTMLTextAreaElement>;

  // typing throttle
  private lastTypingSent = 0;
  private readonly TYPING_THROTTLE_MS = 2000;

  get hasText(): boolean {
    return this.message().trim().length > 0;
  }

  get showSendBtn(): boolean {
    return this.hasText || this.attachments().length > 0;
  }

  constructor() {
    effect(() => {
      if (this.replyTo()) {
        // после рендера превью — сразу в фокус на поле ввода
        queueMicrotask(() => this.textInput?.nativeElement.focus());
      }
    });
  }

  private readonly onVisualViewportResize = (): void => {
    if (document.activeElement === this.textInput?.nativeElement) {
      this.requestScrollToBottom();
    }
  };

  ngOnInit(): void {
    window.visualViewport?.addEventListener('resize', this.onVisualViewportResize);
  }

  ngOnDestroy(): void {
    window.visualViewport?.removeEventListener('resize', this.onVisualViewportResize);
  }

  onEditorFocus(): void {
    this.requestScrollToBottom();
  }

  onEditorBlur(): void {
  }

  private requestScrollToBottom(): void {
    this.scrollToBottomRequested.emit();
    requestAnimationFrame(() => this.scrollToBottomRequested.emit());
  }

  // ─── текст ────────────────────────────────────────────────────────────────

  onContentInput(event: Event) {
    this.message.set((event.target as HTMLTextAreaElement).value);
    this.autoResize();
    this.requestScrollToBottom();

    const now = Date.now();
    if (this.hasText && now - this.lastTypingSent > this.TYPING_THROTTLE_MS) {
      this.lastTypingSent = now;
      const roomId = this.roomId();
      if (roomId != null) {
        this.chatWebSocketService.sendTyping(String(roomId));
      }
    }
  }

  onKeydown(event: KeyboardEvent) {
    if (event.key !== 'Enter') return;

    if (event.shiftKey) {
      event.preventDefault();
      this.insertLineBreak();
      return;
    }

    event.preventDefault();
    this.onSend();
  }

  onSend() {
    const el = this.textInput?.nativeElement;
    const text = (el?.value ?? this.message()).trim();
    if (!text && this.attachments().length === 0) return;

    if (text) this.send.emit(text);

    this.attachments().forEach(a => this.sendFile.emit(a.file));

    this.message.set('');
    this.attachments.set([]);
    this.resetTextarea();
  }

  onSubmit(event: SubmitEvent): void {
    event.preventDefault();
    this.onSend();
  }

  onActionClick(event: MouseEvent): void {
    if (event.detail === 0 && this.showSendBtn) this.onSend();
  }

  onActionPointerUp(event: PointerEvent): void {
    if (this.showSendBtn) this.onSend();
  }

  // ─── emoji ────────────────────────────────────────────────────────────────

  togglePanel(panel: InputPanelType) {
    this.activePanel.set(this.activePanel() === panel ? null : panel);
  }

  onEmojiSelected(emoji: IcqEmoji) {
    // панель сворачивается сразу после выбора
    this.activePanel.set(null);
    this.insertEmoji(emoji);
  }

  private insertEmoji(emoji: IcqEmoji) {
    const el = this.textInput?.nativeElement;
    if (!el) return;

    el.focus();
    const start = el.selectionStart ?? el.value.length;
    const end = el.selectionEnd ?? start;
    el.setRangeText(emoji.code, start, end, 'end');
    this.message.set(el.value);
    this.autoResize();
  }

  private insertLineBreak() {
    const el = this.textInput?.nativeElement;
    if (!el) return;
    const start = el.selectionStart ?? el.value.length;
    const end = el.selectionEnd ?? start;
    el.setRangeText('\n', start, end, 'end');
    this.message.set(el.value);
    this.autoResize();
  }

  // ─── файлы ────────────────────────────────────────────────────────────────

  openFilePicker() {
    this.fileInput?.nativeElement.click();
  }

  async onFilesSelected(event: Event) {
    const input = event.target as HTMLInputElement;
    const files = Array.from(input.files ?? []);
    this.fileError.set('');

    for (const file of files) {
      if (file.size > MAX_FILE_SIZE) {
        this.fileError.set(`${file.name} превышает 100MB`);
        continue;
      }

      const preview = file.type.startsWith('image/')
        ? await this.readAsDataUrl(file)
        : null;

      const type = file.type.startsWith('image/') ? 'image'
        : file.type.startsWith('video/') ? 'video'
        : file.type.startsWith('audio/') ? 'audio'
        : 'file';

      this.attachments.update(prev => [...prev, { file, preview, type }]);
    }

    input.value = ''; // сброс чтобы можно было выбрать тот же файл
  }

  removeAttachment(index: number) {
    this.attachments.update(prev => prev.filter((_, i) => i !== index));
  }

  private readAsDataUrl(file: File): Promise<string> {
    return new Promise(resolve => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.readAsDataURL(file);
    });
  }

  // ─── голос ────────────────────────────────────────────────────────────────

  async onVoiceMouseDown(event: MouseEvent) {
    event.preventDefault();
    if (this.showSendBtn) return;
    if (this.isRecordingActive) return;
    this.isRecordingActive = true;
    await this.voiceRecorder.startRecording();
  }

  async onVoiceMouseUp() {
    if (this.showSendBtn) return;
    if (!this.isRecordingActive) return;
    this.isRecordingActive = false;
    if (!this.voiceRecorder.isRecording) return;
    const blob = await this.voiceRecorder.stopRecording();
    if (blob && this.voiceDuration() >= 1) {
      this.sendVoice.emit(blob);
    }
  }

  onVoiceTouchStart(event: TouchEvent) {
    if (this.showSendBtn) return;
    this.touchStartX = event.touches[0].clientX;
    this.voiceRecorder.startRecording();
  }

  onVoiceTouchMove(event: TouchEvent) {
    const dx = this.touchStartX - event.touches[0].clientX;
    this.isSwipingToCancel.set(dx > 50);
  }

  async onVoiceTouchEnd() {
    if (this.showSendBtn) return;
    if (this.isSwipingToCancel()) {
      this.voiceRecorder.cancelRecording();
      this.isSwipingToCancel.set(false);
      return;
    }
    const blob = await this.voiceRecorder.stopRecording();
    if (blob) this.sendVoice.emit(blob);
    this.isSwipingToCancel.set(false);
  }

  cancelVoice() {
    this.voiceRecorder.cancelRecording();
    this.isSwipingToCancel.set(false);
  }

  formatDuration(s: number): string {
    return this.voiceRecorder.formatDuration(s);
  }

  // ─── утилиты ──────────────────────────────────────────────────────────────

  private autoResize() {
    const el = this.textInput?.nativeElement;
    if (!el) return;

    const style = window.getComputedStyle(el);
    const lineHeight = Number.parseFloat(style.lineHeight) || 24;
    const paddingTop = Number.parseFloat(style.paddingTop) || 0;
    const paddingBottom = Number.parseFloat(style.paddingBottom) || 0;
    const baseHeight = this.elRef.nativeElement.closest('.mobile')
      ? 44
      : Math.ceil(lineHeight + paddingTop + paddingBottom);

    el.style.height = '0px';
    const desiredHeight = Math.ceil(el.scrollHeight);
    el.style.height = Math.max(baseHeight, Math.min(desiredHeight, 120)) + 'px';
  }

  private resetTextarea() {
    const el = this.textInput?.nativeElement;
    if (el) {
      el.value = '';
      el.style.height = this.elRef.nativeElement.closest('.mobile') ? '44px' : '24px';
    }
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent) {
    if (!this.elRef.nativeElement.contains(event.target)) {
      this.activePanel.set(null);
    }
  }

  async stopAndSendVoice() {
    this.isRecordingActive = false;
    const blob = await this.voiceRecorder.stopRecording();
    if (blob) {
      this.sendVoice.emit(blob);
    }
  }
}