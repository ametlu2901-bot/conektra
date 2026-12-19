import json,sys
ks=json.load(open("traducciones/_indice.json",encoding="utf-8"))
a,b=int(sys.argv[1]),int(sys.argv[2])
print("\n".join(f"{i}|{ks[i]}" for i in range(a,min(b,len(ks)))))
