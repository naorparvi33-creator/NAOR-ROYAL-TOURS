"""Phone-friendly screen for the pose editor (runs on a free Google Colab GPU, opens on the phone via a link)."""
import os, sys, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import gradio as gr
from poseedit import edit, load_pipe

ACTIONS = {
    'הורדת יד לצד הגוף': 'arm_down',
    'יד על המותן': 'hand_hip',
    'הרמת יד (נפנוף)': 'arm_up',
    'יישור רגל': 'leg_straight',
}
SIDES = {'ביד/ברגל שבצד שמאל של התמונה': 'left', 'ביד/ברגל שבצד ימין של התמונה': 'right'}


def run(img, action, side, again):
    if img is None:
        raise gr.Error('קודם מעלים תמונה')
    seed = random.randint(1, 10**6) if again else 1
    try:
        return edit(img, ACTIONS[action], SIDES[side], steps=25, seed=seed)
    except RuntimeError as e:
        if 'no person' in str(e):
            raise gr.Error('לא זוהה אדם בתמונה. נסו תמונה שבה הגוף נראה טוב.')
        raise gr.Error('משהו השתבש: ' + str(e))


CSS = """
.gradio-container{direction:rtl;font-family:Heebo,Arial,sans-serif;max-width:640px!important;margin:auto}
#go{background:#5c0f19;color:#fff;font-size:18px}
"""

with gr.Blocks(title='עריכת פוזה בתמונה', css=CSS) as demo:
    gr.Markdown('## עריכת פוזה בתמונה\nמעלים תמונה, בוחרים מה לשנות – רק היד או הרגל משתנות. הפנים והרקע נשארים בדיוק כמו במקור.')
    inp = gr.Image(type='pil', label='התמונה שלך', sources=['upload'], height=420)
    action = gr.Radio(list(ACTIONS), value='הורדת יד לצד הגוף', label='מה לשנות')
    side = gr.Radio(list(SIDES), value=list(SIDES)[0], label='איזו יד / רגל')
    with gr.Row():
        go = gr.Button('החל שינוי', elem_id='go')
        again = gr.Button('ניסיון נוסף (גרסה אחרת)')
    out = gr.Image(type='pil', label='התוצאה – לחיצה ארוכה כדי לשמור', format='jpeg', height=520)
    go.click(lambda i, a, s: run(i, a, s, False), [inp, action, side], out)
    again.click(lambda i, a, s: run(i, a, s, True), [inp, action, side], out)

if __name__ == '__main__':
    load_pipe()  # load the models once, before the link is shared
    demo.queue(max_size=8).launch(share='--local' not in sys.argv, server_name='0.0.0.0', server_port=7860)
