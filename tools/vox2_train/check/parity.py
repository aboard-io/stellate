"""Does the engine's version 5 net say what the trainer's does? parity.py NET.pt CARD.bin PARITY_PROGRAM CACHE.pt"""
import os,sys,subprocess,tempfile,math,numpy as np,torch
sys.path.insert(0,os.path.join(os.path.dirname(os.path.abspath(__file__)),'..'));import train_vox_v5 as t
S=torch.load(sys.argv[1],weights_only=False);net=t.Net(S['hid']);net.load_state_dict(S['state']);net.eval();R=torch.load(sys.argv[4],weights_only=False)['records'];worst=0
for r in R[40::1100]:
    own=math.log2(S['spk_f0'][r['spk']]/150);n,T=len(r['P']),len(r['Y']);w=tempfile.mkdtemp();t.phrase_place(r['P'])
    np.concatenate([[n,T,own],r['P'].ravel(),np.c_[r['idx'],r['fx']].ravel()]).astype('<f4').tofile(w+'/in');subprocess.run([sys.argv[3],sys.argv[2],w+'/in',w+'/out'],check=True);o=np.fromfile(w+'/out','<f4')
    with torch.no_grad():y,d,_=net(torch.from_numpy(r['P'])[None],torch.from_numpy(r['idx'])[None],torch.from_numpy(r['fx'])[None],torch.tensor([own],dtype=torch.float32))
    y=y[0].numpy();e=o[:T*t.OUT].reshape(T,-1);y[:,t.A:]=np.clip(y[:,t.A:],[0,0,-9,0],[1.2,1,9,1]);y[:,:t.A]=np.clip(y[:,:t.A],-72,12);D=np.clip(d[0,:,0].exp().numpy(),18,420);f=lambda a,b:float(np.sqrt(np.mean((a-b)**2)));q=(f(y[:,:t.A],e[:,:t.A]),f(y[:,t.A],e[:,t.A]),f(y[:,t.ST],e[:,t.ST]),f(D,o[T*t.OUT:][:n]))
    print('bands %.3f dB, level %.4f, pitch %.4f st, lengths %.2f ms apart'%q);worst=max(worst,q[0])
sys.exit(worst>.5)
