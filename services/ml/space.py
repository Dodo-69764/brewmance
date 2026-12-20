"""Entry point on Hugging Face.

Free accounts can only create Gradio Spaces (Docker Spaces are paid), and free
Gradio Spaces run on ZeroGPU. ZeroGPU needs a Gradio app with one @spaces.GPU
function, so we start a tiny page and add our API routes to its server.
The models themselves run on the CPU and never use GPU quota.
"""
import logging

import gradio as gr
import spaces

from app.main import router, start_loading

logging.basicConfig(level=logging.INFO)


@spaces.GPU(duration=5)
def gpu_check():
    return "ok"


with gr.Blocks(title="Brewmance ML") as demo:
    gr.Markdown("# ☕ Brewmance ML service\nPrivate API for the Brewmance app. See `/health`.")
    gr.Button("GPU check").click(gpu_check, outputs=gr.Textbox(label="Result"))

app, _, _ = demo.launch(
    server_name="0.0.0.0", server_port=7860, prevent_thread_lock=True, ssr_mode=False
)
app.router.routes[:0] = router.routes  # ahead of Gradio's catch-all routes
start_loading()
demo.block_thread()
