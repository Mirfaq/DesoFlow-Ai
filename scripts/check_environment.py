import platform, sys, shutil
try:
 import torch
 print("Python:",sys.version)
 print("Platform:",platform.platform())
 print("Torch:",torch.__version__)
 print("CUDA available:",torch.cuda.is_available())
 if torch.cuda.is_available():
  for i in range(torch.cuda.device_count()):
   print("GPU",i,torch.cuda.get_device_name(i), "VRAM_GB", round(torch.cuda.get_device_properties(i).total_memory/1024**3,2))
except Exception as e: print("Torch check:",e)
print("nvidia-smi:",shutil.which("nvidia-smi"))
