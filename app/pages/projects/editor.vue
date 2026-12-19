<script setup lang="ts">
import { DocumentArrowUp20Regular, DocumentSave20Regular, Delete20Regular } from "@ntkrnl64/fluentui-vue-icons";
import type { ComponentPublicInstance } from "vue";
import type { ViewUpdate } from "@codemirror/view";
import type { EditorState, Extension } from "@codemirror/state";

const { t } = useI18n();

interface LanguageOption {
  value: string;
  label: string;
  extensions: string[];
}

const languages: LanguageOption[] = [
  { value: "text/plain", label: "Plain Text", extensions: [".txt"] },
  { value: "javascript", label: "JavaScript", extensions: [".js", ".mjs"] },
  { value: "python", label: "Python", extensions: [".py"] },
  { value: "html", label: "HTML", extensions: [".html", ".htm"] },
  { value: "css", label: "CSS", extensions: [".css"] },
  { value: "text/x-csrc", label: "C", extensions: [".c"] },
  { value: "text/x-c++src", label: "C++", extensions: [".cpp", ".cc", ".cxx"] },
  { value: "text/x-java", label: "Java", extensions: [".java"] },
  { value: "markdown", label: "Markdown", extensions: [".md"] },
];

// 文件选择器提示：真正的类型校验仍在 handleFileUpload 中完成。
const acceptedExtensions = languages
  .flatMap((item) => item.extensions)
  .join(",");

const code = ref("");
const fileName = ref("myfile");
const language = ref("text/plain");
const status = ref("就绪 - 开始编写代码");
const showHelp = ref(false);
const showClearConfirm = ref(false);
const fileInput = ref<HTMLInputElement | ComponentPublicInstance>();
const cursorPosition = ref({ line: 1, column: 1 });

// 跟踪当前读取任务：新上传/卸载时取消旧读取，避免回调写入已卸载的组件。
let activeReader: FileReader | null = null;
let isUnmounted = false;
const currentLanguage = computed(
  () => languages.find((item) => item.value === language.value)?.label ?? "Plain Text",
);

// 监听站点是否处于暗色模式（由 @nuxtjs/color-mode 统一管理，自动跟随 light/dark/system）
const colorMode = useColorMode();
const isDark = computed(() => colorMode.value === "dark");

// CodeMirror 核心、主题与语言包全部按需动态加载，避免进入编辑器页首屏 chunk
type CodemirrorComponent = typeof import("vue-codemirror").Codemirror;

const Codemirror = shallowRef<CodemirrorComponent>();
const basicSetup = shallowRef<Extension>();
const oneDark = shallowRef<Extension>();
const editorTheme = shallowRef<Extension>();
const currentLangExtension = shallowRef<Extension>();
const editorLoading = ref(true);
const editorLoadError = ref("");

const languageLoaders: Record<string, () => Promise<Extension>> = {
  javascript: () => import("@codemirror/lang-javascript").then((module) => module.javascript()),
  python: () => import("@codemirror/lang-python").then((module) => module.python()),
  html: () => import("@codemirror/lang-html").then((module) => module.html()),
  css: () => import("@codemirror/lang-css").then((module) => module.css()),
  "text/x-csrc": () => import("@codemirror/lang-cpp").then((module) => module.cpp()),
  "text/x-c++src": () => import("@codemirror/lang-cpp").then((module) => module.cpp()),
  "text/x-java": () => import("@codemirror/lang-java").then((module) => module.java()),
  markdown: () => import("@codemirror/lang-markdown").then((module) => module.markdown()),
};

const languageCache = new Map<string, Extension>();
let languageRequestId = 0;

async function loadLanguage(value: string) {
  const loader = languageLoaders[value];
  const requestId = ++languageRequestId;

  if (!loader) {
    currentLangExtension.value = undefined;
    return;
  }

  const cached = languageCache.get(value);
  if (cached) {
    currentLangExtension.value = cached;
    return;
  }

  try {
    const extension = await loader();
    languageCache.set(value, extension);
    if (requestId === languageRequestId) {
      currentLangExtension.value = extension;
    }
  } catch (error) {
    if (requestId === languageRequestId) {
      currentLangExtension.value = undefined;
      updateStatus("语言包加载失败");
    }
    console.error("CodeMirror language load failed:", error);
  }
}

// 拼装顺序：基础功能 -> 暗色主题(可选) -> 自定义透明样式 -> 语言包
const extensions = computed<Extension[]>(() => {
  const base: Extension[] = [];

  if (basicSetup.value) base.push(basicSetup.value);
  if (isDark.value && oneDark.value) base.push(oneDark.value);
  if (editorTheme.value) base.push(editorTheme.value);
  if (currentLangExtension.value) base.push(currentLangExtension.value);

  return base;
});

async function loadEditor() {
  if (Codemirror.value) return;

  editorLoading.value = true;
  editorLoadError.value = "";

  try {
    const [codemirrorModule, viewModule, themeModule, componentModule] = await Promise.all([
      import("codemirror"),
      import("@codemirror/view"),
      import("@codemirror/theme-one-dark"),
      import("vue-codemirror"),
    ]);

    basicSetup.value = codemirrorModule.basicSetup;
    oneDark.value = themeModule.oneDark;
    editorTheme.value = viewModule.EditorView.theme({
      "&": {
        height: "100%",
        backgroundColor: "transparent",
      },
      "&.cm-focused": {
        outline: "none",
      },
      ".cm-scroller": {
        fontFamily:
          "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono', 'Courier New', monospace",
        lineHeight: "1.65",
        fontSize: "0.875rem",
      },
      ".cm-content": {
        padding: "14px 0",
      },
      // 让行号背景透明，颜色跟随外部主题的 muted-foreground
      ".cm-gutters": {
        backgroundColor: "transparent",
        borderRight: "none",
        color: "hsl(var(--muted-foreground))",
      },
    });

    await loadLanguage(language.value);
    Codemirror.value = componentModule.Codemirror;
  } catch (error) {
    editorLoadError.value = "编辑器加载失败，请检查网络后重试。";
    console.error("CodeMirror load failed:", error);
  } finally {
    editorLoading.value = false;
  }
}

watch(language, (value) => {
  if (Codemirror.value) void loadLanguage(value);
});

function updateCursorFromState(state: EditorState) {
  const pos = state.selection.main.head;
  const line = state.doc.lineAt(pos);
  cursorPosition.value = {
    line: line.number,
    column: pos - line.from + 1,
  };
}

function handleReady(payload: { state: EditorState }) {
  updateCursorFromState(payload.state);
}

function handleUpdate(viewUpdate: ViewUpdate) {
  updateCursorFromState(viewUpdate.state);
}

function updateStatus(message: string) {
  status.value = message;
}

/** 表单控件内的快捷键不拦截，避免影响输入框/下拉框的原生编辑行为。 */
function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.closest(".cm-editor")) return false;
  if (target.isContentEditable) return true;
  return ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName);
}

function handleKeydown(event: KeyboardEvent) {
  if (isEditableTarget(event.target)) return;
  const modifier = event.ctrlKey || event.metaKey;
  if (modifier && event.key.toLowerCase() === "s") {
    event.preventDefault();
    saveFile();
  } else if (modifier && event.key.toLowerCase() === "e") {
    event.preventDefault();
    requestClear();
  }
}

const INVALID_FILENAME_CHARACTERS = /[<>:"/\\|?*]/g;

/** 清理下载文件名：移除路径分隔符、控制字符并限制长度。 */
function sanitizeFilename(value: string): string {
  const cleaned = Array.from(value)
    .filter((character) => {
      const codePoint = character.codePointAt(0) ?? 0;
      return codePoint >= 0x20 && codePoint !== 0x7f;
    })
    .join("")
    .replace(INVALID_FILENAME_CHARACTERS, "_")
    .trim();
  const truncated = Array.from(cleaned).slice(0, 180).join("");
  if (!truncated || truncated === "." || truncated === "..") return "file";
  return truncated;
}

function saveFile() {
  if (!code.value.trim()) {
    updateStatus("提示：编辑器内容为空");
    return;
  }
  const name = sanitizeFilename(fileName.value);
  fileName.value = name;
  const blob = new Blob([code.value], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  // 立即 revoke 可能让部分浏览器来不及开始下载，延迟释放 Blob URL。
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  updateStatus(`文件已下载: ${name}`);
}

function openFilePicker() {
  const input = fileInput.value;
  if (!input) return;
  // 兼容原生 <input> 与组件形式：组件 ref 指向实例，需要取 $el 才能触发 click。
  const element = input instanceof HTMLInputElement ? input : input.$el;
  if (element instanceof HTMLInputElement) {
    element.click();
  }
}

function cancelActiveRead() {
  if (!activeReader) return;
  activeReader.abort();
  activeReader = null;
}

function handleFileUpload(event: Event) {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = "";
  if (!file) return;
  if (file.size > 10 * 1024 * 1024) {
    updateStatus("错误：文件过大（最大支持 10MB）");
    return;
  }

  const extension = `.${file.name.split(".").pop()?.toLowerCase() ?? ""}`;
  const detected = languages.find((item) => item.extensions.includes(extension));
  if (!detected) {
    updateStatus(`错误：不支持的文件类型 ${extension}`);
    return;
  }

  cancelActiveRead();
  const reader = new FileReader();
  activeReader = reader;

  reader.onload = () => {
    if (activeReader !== reader || isUnmounted) return;
    activeReader = null;
    const text = typeof reader.result === "string" ? reader.result : "";
    // readAsText 对二进制文件会保留 NUL 字节，借此拒绝改扩展名伪装的二进制文件。
    if (text.includes("\u0000")) {
      updateStatus("错误：不支持二进制文件");
      return;
    }
    code.value = text;
    fileName.value = file.name;
    language.value = detected.value;
    updateStatus(`已加载文件: ${file.name}`);
  };
  reader.onerror = () => {
    if (activeReader !== reader || isUnmounted) return;
    activeReader = null;
    updateStatus("错误：无法读取文件");
  };
  reader.onabort = () => {
    if (activeReader === reader) activeReader = null;
  };
  reader.readAsText(file);
}

function requestClear() {
  if (!code.value.trim()) {
    updateStatus("提示：编辑器内容已为空");
    return;
  }
  showClearConfirm.value = true;
}

function performClear() {
  code.value = "";
  fileName.value = "myfile";
  language.value = "text/plain";
  showClearConfirm.value = false;
  updateStatus("编辑器内容已清空");
}

function handleLanguageChange(value: unknown) {
  language.value = String(value ?? "text/plain");
  updateStatus(`已切换到: ${currentLanguage.value}`);
}

// 初始化时挂载全局快捷键，并在客户端按需加载编辑器
onMounted(() => {
  window.addEventListener("keydown", handleKeydown);
  void loadEditor();
});

onUnmounted(() => {
  isUnmounted = true;
  cancelActiveRead();
  window.removeEventListener("keydown", handleKeydown);
});
</script>

<template>
  <div>
    <main class="mx-auto flex min-h-[calc(100vh-5rem)] w-[calc(100%-2rem)] max-w-6xl flex-col py-8 sm:py-12">
      <header class="page-header">
        <p class="page-eyebrow">{{ t("pageHeaders.editor.eyebrow") }}</p>
        <h1 class="page-title">{{ t("pageHeaders.editor.title") }}</h1>
        <p class="page-description">{{ t("pageHeaders.editor.description") }}</p>
      </header>

      <section class="flex flex-1 flex-col overflow-hidden rounded-2xl border bg-card shadow-xl">
        <!-- 工具栏 -->
        <div class="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-b px-4 py-3">
          <div class="flex flex-wrap gap-3">
            <Button variant="outline" @click="openFilePicker">
              <DocumentArrowUp20Regular /> 上传
            </Button>
            <Button @click="saveFile">
              <DocumentSave20Regular /> 下载
            </Button>
            <Input ref="fileInput" class="hidden" type="file" :accept="acceptedExtensions" @change="handleFileUpload" />
          </div>
          <Button class="flex ml-auto" @click="requestClear">
            <Delete20Regular /> 清空
          </Button>
        </div>

        <!-- 文件名 / 语言 -->
        <div class="flex flex-col gap-y-4 border-b p-4 sm:flex-row sm:items-start sm:justify-between">
          <Field class="sm:w-1/2">
            <FieldLabel for="editor-file-name">文件名</FieldLabel>
            <Input id="editor-file-name" v-model="fileName" placeholder="输入文件名" />
          </Field>
          <Field class="sm:w-1/4">
            <FieldLabel for="editor-language">语言</FieldLabel>
            <Select :model-value="language" @update:model-value="handleLanguageChange">
              <SelectTrigger id="editor-language" class="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem v-for="item in languages" :key="item.value" :value="item.value">
                  {{ item.label }}
                </SelectItem>
              </SelectContent>
            </Select>
          </Field>
        </div>

        <!-- 代码编辑区（CodeMirror 6，按需动态加载） -->
        <div class="flex min-h-112 flex-1 flex-col overflow-hidden bg-muted/40">
          <div v-if="editorLoading" class="flex flex-1 items-center justify-center gap-2 text-sm text-muted">
            <Spinner class="size-4" aria-hidden="true" />
            正在加载编辑器…
          </div>
          <div v-else-if="editorLoadError"
            class="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-sm text-muted">
            <p>{{ editorLoadError }}</p>
            <Button variant="outline" size="sm" type="button" @click="loadEditor">重试</Button>
          </div>
          <Codemirror v-else-if="Codemirror" v-model="code" :extensions="extensions" placeholder="开始编写代码..."
            :indent-with-tab="true" :tab-size="4" :autofocus="true" class="flex-1" @ready="handleReady"
            @update="handleUpdate" />
        </div>

        <!-- 状态栏 -->
        <div class="flex flex-wrap items-center justify-between gap-3 border-t px-4 py-2 text-xs">
          <span>{{ status }}</span>
          <Button variant="link" size="sm" class="h-auto p-0 text-xs" @click="showHelp = true">
            使用说明
          </Button>
          <span>行数: {{ cursorPosition.line }} | 列数: {{ cursorPosition.column }}</span>
        </div>
      </section>
    </main>

    <!-- 使用说明 -->
    <Dialog v-model:open="showHelp">
      <DialogContent class="max-w-2xl">
        <DialogHeader>
          <DialogTitle class="text-lg font-semibold">使用说明</DialogTitle>
          <DialogDescription class="mt-1">
            欢迎使用代码编辑器！你可以在线编写代码，并随时下载到本地继续编辑。
          </DialogDescription>
        </DialogHeader>

        <div class="space-y-5 text-sm">
          <section>
            <h3 class="mb-2 font-semibold">核心功能</h3>
            <ul class="list-disc space-y-1.5 pl-5 text-muted-foreground">
              <li>支持 JavaScript、Python、HTML、CSS、C/C++、Java 和 Markdown。</li>
              <li>支持本地文件上传、下载和根据扩展名自动识别语言。</li>
              <li>内置语法高亮、行号、括号匹配与自动缩进。</li>
              <li>实时显示光标位置，支持 Tab 缩进。</li>
            </ul>
          </section>

          <section>
            <h3 class="mb-2 font-semibold">快捷键</h3>
            <ul class="list-disc space-y-1.5 pl-5 text-muted-foreground">
              <li><strong class="text-foreground">Ctrl / ⌘ + S</strong>：下载当前文件。</li>
              <li><strong class="text-foreground">Ctrl / ⌘ + E</strong>：打开清空确认。</li>
              <li><strong class="text-foreground">Tab</strong>：插入四个空格。</li>
            </ul>
          </section>
        </div>
      </DialogContent>
    </Dialog>

    <!-- 清空确认（AlertDialog：破坏性操作必须显式选择） -->
    <AlertDialog v-model:open="showClearConfirm">
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle class="text-lg font-semibold">确认操作</AlertDialogTitle>
          <AlertDialogDescription>
            您确定要清空编辑器中的所有内容吗？此操作无法撤销。
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>取消</AlertDialogCancel>
          <AlertDialogAction @click="performClear">确认清空</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  </div>

</template>