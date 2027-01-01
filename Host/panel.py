"""Desktop controls for explicit host sessions."""
import atexit
import ctypes
import os
import sys
import time
import tkinter as tk
import webbrowser
from pathlib import Path
from tkinter import messagebox

from private_lan import FirewallSession

INK = '#edf4f4'
MUTED = '#a8bfc5'
LIME = '#cdff78'
WATER = '#7ce4eb'
DARK = '#0a171e'
TILE = '#132931'
BORDER = '#2a4751'
WARNING = '#ffc086'
MODES = {
    'local':('Local test','Only on this computer. Open the address in two windows to test co-op.'),
    'lan':('Private LAN','Share an HTTP address on your home network. Windows may ask for network access.'),
    'internet':('Internet','Cloudflare creates a temporary public HTTPS link. Anyone with the link can open the game and gallery until you stop hosting.')
}


class Panel:
    def __init__(self, root, session, release):
        self.root, self.session = root, session
        self.mode = 'local'
        self.running = False
        self.active_link = ''
        self.security_deadline = None
        root.configure(bg=DARK)
        root.title('Riftline 3050 | Host')
        root.resizable(False,False)
        root.protocol('WM_DELETE_WINDOW',self.close)
        root.bind('<Escape>',lambda _:self.close())
        icon = Path(sys._MEIPASS) / 'riftline.ico' if getattr(sys,'frozen',False) else Path(__file__).resolve().parents[1] / 'desktop' / 'riftline.ico'
        if icon.is_file():
            root.iconbitmap(str(icon))
        frame = tk.Frame(root,bg=DARK,padx=25,pady=21)
        frame.pack(fill='both',expand=True)
        header = tk.Frame(frame,bg=DARK)
        header.pack(fill='x')
        self.label(header,'RIFTLINE',size=22,weight='bold italic').pack(side='left')
        self.label(header,' 3050',LIME,16,'bold italic').pack(side='left')
        self.label(header,'MULTIPLAYER    /    '+release,MUTED,9,'bold').pack(side='right')
        self.label(frame,'Host a session',size=15,weight='bold').pack(anchor='w',pady=(17,10))
        tabs = tk.Frame(frame,bg=DARK)
        tabs.pack(fill='x')
        self.tabs = {}
        for index,(mode,(title,_)) in enumerate(MODES.items()):
            tabs.columnconfigure(index,weight=1,uniform='mode')
            tab = self.button(tabs,title,lambda value=mode:self.choose(value))
            tab.grid(row=0,column=index,sticky='ew',padx=(0,5 if index<2 else 0))
            self.tabs[mode] = tab
        width = self.root.winfo_fpixels('1i') * 5.7
        self.explain = self.label(frame,'',MUTED,height=3,wraplength=int(width))
        self.explain.pack(fill='x',pady=7)
        controls = tk.Frame(frame,bg=DARK)
        controls.pack(fill='x')
        self.label(controls,'TCP PORT',MUTED,9,'bold').pack(side='left',padx=(0,12))
        self.port = tk.Entry(controls,fg=INK,bg=TILE,insertbackground=INK,width=8,justify='center',
                             font=('Consolas',12,'bold'),relief='flat',highlightthickness=1,
                             highlightbackground=BORDER,highlightcolor=LIME,disabledforeground=MUTED,disabledbackground=DARK)
        self.port.insert(0,'3050')
        self.port.pack(side='left',ipady=8)
        self.start_button = self.button(controls,'Start local test',self.toggle,LIME,DARK)
        self.start_button.pack(side='right',fill='x',expand=True,padx=(22,0))
        self.permission = self.button(frame,'Allow this port on Private networks',self.request_rule)
        box = tk.Frame(frame,bg=TILE,padx=15,pady=13)
        box.pack(fill='x',pady=(17,0))
        self.status = self.label(box,'OFFLINE',MUTED,9,'bold')
        self.status.pack(anchor='w')
        self.url = tk.StringVar()
        self.address = tk.Entry(box,textvariable=self.url,fg=INK,readonlybackground=TILE,font=('Consolas',11),
                                relief='flat',state='readonly',width=58)
        self.address.pack(fill='x',pady=(6,10))
        actions = tk.Frame(box,bg=TILE)
        actions.pack(fill='x')
        self.copy_button = self.button(actions,'Copy address',self.copy,BORDER)
        self.copy_button.pack(side='left',fill='x',expand=True,padx=(0,4))
        self.open_button = self.button(actions,'Open game',self.open_game,BORDER)
        self.open_button.pack(side='left',fill='x',expand=True,padx=(4,0))
        self.note = self.label(frame,'',MUTED,height=3,wraplength=int(width))
        self.note.pack(fill='x',pady=(10,0))
        self.box = box
        self.choose('local')
        self.idle()
        self.root.after(180,self.update)

    @staticmethod
    def label(parent,text,color=INK,size=10,weight='normal',**options):
        return tk.Label(parent,text=text,font=('Segoe UI',size,weight),fg=color,bg=parent.cget('bg'),
                        justify='left',anchor='w',padx=0,pady=0,**options)

    @staticmethod
    def button(parent,text,command,bg=TILE,fg=INK):
        return tk.Button(parent,text=text,command=command,bg=bg,fg=fg,activebackground=WATER,
                         activeforeground=DARK,disabledforeground='#7f989f',font=('Segoe UI',10,'bold'),
                         relief='flat',overrelief='ridge',borderwidth=1,highlightthickness=0,
                         padx=13,pady=7,cursor='hand2')

    def choose(self, mode):
        if self.running:
            return
        self.mode = mode
        for value,tab in self.tabs.items():
            tab.configure(bg=LIME if value==mode else TILE,fg=DARK if value==mode else INK)
        self.explain.configure(text=MODES[mode][1],fg=WARNING if mode=='internet' else MUTED)
        self.start_button.configure(text={'lan':'Start LAN host','local':'Start local test','internet':'Start internet host'}[mode])
        self.permission.pack_forget()
        if mode=='lan' and getattr(sys,'frozen',False):
            self.permission.configure(state='disabled',text='Optional firewall access after LAN starts')
            self.permission.pack(fill='x',before=self.box,pady=(10,0))
        self.note.configure(text='Choose a connection and start the host. Leave this window open while you play.',fg=MUTED)

    def idle(self):
        self.active_link = ''
        self.running = False
        self.security_deadline = None
        self.start_button.configure(bg=LIME,fg=DARK)
        self.port.configure(state='normal')
        for tab in self.tabs.values():
            tab.configure(state='normal')
        self.choose(self.mode)
        self.status.configure(text='OFFLINE',fg=MUTED)
        self.url.set('Your address will appear here')
        self.copy_button.configure(state='disabled')
        self.open_button.configure(state='disabled')

    def stop(self,message='',error=False):
        try:
            self.session.stop()
        except (RuntimeError,OSError) as exc:
            message,error = str(exc),True
        self.idle()
        if message:
            self.note.configure(text=message,fg=WARNING if error else MUTED)
        return error

    def toggle(self):
        if self.running:
            self.stop('Hosting stopped. The address is no longer active.')
            return
        try:
            self.session.start(self.mode,self.port.get())
        except (OSError,ValueError,RuntimeError) as exc:
            self.stop(str(exc),True)
            return
        self.running = True
        for tab in self.tabs.values():
            tab.configure(state='disabled',bg=BORDER if tab==self.tabs[self.mode] else TILE)
        self.port.configure(state='disabled')
        self.start_button.configure(text='Stop hosting',bg='#673638',fg='#fff0e0')
        self.status.configure(text='CONNECTING',fg=WATER)
        self.url.set('Requesting a temporary link...')
        self.note.configure(text='This can take up to a minute.',fg=MUTED)
        if self.mode=='lan':
            self.permission.configure(state='normal',text=f'Allow TCP {self.session.port} on Private networks until Stop')

    def update(self):
        if self.running:
            try:
                self.session.poll()
                if self.session.urls and not self.active_link:
                    self.active_link = self.session.urls[0]
                    self.url.set(self.active_link)
                    self.status.configure(text='HOSTING    /    '+MODES[self.mode][0].upper(),fg=LIME)
                    self.copy_button.configure(state='normal')
                    self.open_button.configure(state='normal')
                    text = 'Open the game, choose Multiplayer and create a room. Send your friend the address and room code.'
                    if self.mode=='local':
                        text = 'Create a room under Multiplayer. Open a second window and join using the room code.'
                    if self.mode=='internet':
                        text += ' The link can take a moment to connect.'
                    if len(self.session.urls)>1:
                        text += ' Other addresses: '+'  '.join(self.session.urls[1:])
                    self.note.configure(text=text,fg=MUTED)
                if self.security_deadline:
                    rule = self.session.firewall
                    if rule.signalled('ready'):
                        self.security_deadline = None
                        self.permission.configure(text=f'TCP {self.session.port} allowed on this private subnet until Stop')
                    elif rule.signalled('failed') or time.monotonic()>self.security_deadline:
                        self.security_deadline = None
                        self.permission.configure(text='Windows could not confirm permission. Stop to reset.')
            except (RuntimeError,OSError) as exc:
                self.stop(str(exc),True)
        self.root.after(180,self.update)

    def request_rule(self):
        if not self.running or self.mode!='lan' or self.session.firewall:
            return
        port = self.session.port
        if not messagebox.askokcancel('Private LAN access',
          f'Allow nearby devices on your private subnet to reach RiftlineHost.exe on TCP port {port}? '
          'This rule will be removed when hosting stops. Windows will ask for administrator permission.',parent=self.root):
            return
        try:
            rule = FirewallSession(port)
            rule.request()
            self.session.firewall = rule
            self.security_deadline = time.monotonic()+20
            self.permission.configure(text='Waiting for Windows...',state='disabled')
        except (RuntimeError,OSError) as exc:
            self.note.configure(text=str(exc),fg=WARNING)

    def copy(self):
        if self.active_link:
            self.root.clipboard_clear()
            self.root.clipboard_append(self.active_link)
            self.note.configure(text='Address copied. Your room code appears in Multiplayer after you create a room.',fg=LIME)

    def open_game(self):
        if self.active_link and not webbrowser.open(self.active_link):
            self.note.configure(text='Copy the address and paste it into your browser.',fg=WARNING)

    def close(self):
        if self.stop():
            messagebox.showwarning('Check LAN permission',self.note.cget('text'),parent=self.root)
        self.root.destroy()


def launch(session, release, notice=''):
    if os.name=='nt':
        ctypes.windll.user32.SetProcessDPIAware()
    root = tk.Tk()
    atexit.register(session.stop)
    panel = Panel(root,session,release)
    if notice:
        panel.note.configure(text=notice,fg=WARNING)
    try:
        root.mainloop()
    finally:
        session.stop()
